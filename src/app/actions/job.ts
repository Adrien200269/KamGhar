"use server";

import { cache } from "react";
import { after } from "next/server";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { getFastAuthUser, getFastAuthUserId } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import { CreateJobSchema, JobStatusSchema, CreateApplicationSchema } from "@/lib/validations";
import { sendHiredEmail } from "@/lib/email";
import { NEPAL_DISTRICTS } from "@/lib/constants";

function resolveDistrictFromAddress(address?: string | null): string {
  if (!address) return "Kathmandu";
  const lower = address.toLowerCase();
  const matched = NEPAL_DISTRICTS.find((d) => lower.includes(d.toLowerCase()));
  return matched || "Kathmandu";
}

export type JobActionResult = {
  success: boolean;
  error?: string;
  jobId?: string;
  broadcastCount?: number;
  requiresBoostForUrgent?: boolean;
};

/* ── Shared helper: 5 km Urgent Broadcast to opted-in workers ─── */
export async function dispatchUrgentBroadcastForJob(job: {
  id: string;
  title: string;
  address: string;
  budget: number | null;
  latitude: number;
  longitude: number;
}): Promise<number> {
  const nearbyWorkers = await prisma.workerProfile.findMany({
    where: {
      latitude: { not: null },
      longitude: { not: null },
      urgentAlertsEnabled: true,
      OR: [{ isAvailableNow: true }, { kycStatus: "VERIFIED" }],
    },
    select: {
      id: true,
      userId: true,
      latitude: true,
      longitude: true,
    },
  });

  const { calculateHaversineDistanceKm } = await import("@/lib/geo");
  const matchedWorkers = nearbyWorkers.filter((w) => {
    if (!w.latitude || !w.longitude) return false;
    const dist = calculateHaversineDistanceKm(job.latitude, job.longitude, w.latitude, w.longitude);
    return dist <= 5;
  });

  await Promise.allSettled(
    matchedWorkers.slice(0, 10).map((w) =>
      prisma.notification.create({
        data: {
          userId: w.userId,
          type: "URGENT_BROADCAST",
          title: `🚨 Urgent Gig Alert: ${job.title}`,
          titleNe: `🚨 आपतकालीन काम: ${job.title}`,
          message: `Urgent requirement in ${job.address} • Budget Rs. ${job.budget || "Negotiable"}`,
          messageNe: `${job.address} मा तत्काल आवश्यक • बजेट रु. ${job.budget || "सहमति अनुसार"}`,
          link: "/jobs",
          isRead: false,
        },
      })
    )
  );

  return matchedWorkers.length;
}

export type PostJobEligibility = {
  status: "ALLOWED" | "UNAUTHENTICATED" | "WORKER_RESTRICTED";
  defaultDistrict: string;
};

/* ── Check whether the current user can open Post Job modal ─── */
export async function getPostJobEligibility(): Promise<PostJobEligibility> {
  const userId = await getFastAuthUserId();
  if (!userId) {
    return { status: "UNAUTHENTICATED", defaultDistrict: "Kathmandu" };
  }

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        recruiterProfile: { select: { address: true } },
      },
    });

    if (dbUser?.role === "WORKER") {
      return { status: "WORKER_RESTRICTED", defaultDistrict: "Kathmandu" };
    }

    return {
      status: "ALLOWED",
      defaultDistrict: resolveDistrictFromAddress(dbUser?.recruiterProfile?.address),
    };
  } catch {
    return { status: "ALLOWED", defaultDistrict: "Kathmandu" };
  }
}

/* ── Create a new Job ─────────────────────────────────────── */
export async function createJob(rawInput: unknown): Promise<JobActionResult> {
  const parseResult = CreateJobSchema.safeParse(rawInput);
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.issues[0]?.message ?? "Invalid job details provided",
    };
  }

  const user = await getFastAuthUser();
  if (!user) {
    return { success: false, error: "Please log in to post a job." };
  }

  const { title, description, category, urgency, budget, latitude, longitude, address, audioUrl } = parseResult.data;

  try {
    // Ensure user exists in database and has a profile
    let dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      include: { recruiterProfile: true },
    });

    if (dbUser && dbUser.role === "WORKER") {
      return {
        success: false,
        error: "Only recruiter accounts can post jobs. Workers can explore and apply to open gigs.",
      };
    }

    if (!dbUser) {
      const name = (typeof user.user_metadata?.name === "string" ? user.user_metadata.name : null) || user.email?.split("@")[0] || "Recruiter";
      dbUser = await prisma.user.create({
        data: {
          id: user.id,
          email: user.email!,
          role: "RECRUITER",
          recruiterProfile: {
            create: { name, address },
          },
        },
        include: { recruiterProfile: true },
      });
    } else if (!dbUser.recruiterProfile) {
      const name = (typeof user.user_metadata?.name === "string" ? user.user_metadata.name : null) || user.email?.split("@")[0] || "Recruiter";
      await prisma.recruiterProfile.create({
        data: {
          userId: user.id,
          name,
          address,
        },
      });
    }

    const isAdmin = dbUser?.role === "ADMIN";
    const requiresBoostForUrgent = urgency === "URGENT" && !isAdmin;

    const job = await prisma.job.create({
      data: {
        recruiterId: user.id,
        title,
        description,
        category,
        // Regular recruiters must Boost to activate URGENT + 5km broadcast
        urgency: requiresBoostForUrgent ? "HIGH" : urgency,
        budget: budget ?? null,
        latitude,
        longitude,
        address,
        audioUrl: audioUrl || null,
        status: "OPEN",
      },
    });

    // Only admins get free immediate urgent broadcast; recruiters activate it upon Boost payment
    let broadcastCount = 0;
    if (urgency === "URGENT" && isAdmin) {
      broadcastCount = await dispatchUrgentBroadcastForJob(job);
    }

    revalidatePath("/dashboard");
    revalidatePath("/jobs");

    return {
      success: true,
      jobId: job.id,
      broadcastCount,
      requiresBoostForUrgent,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create job";
    console.error("Job creation error:", message);
    return { success: false, error: "An unexpected database error occurred. Please try again." };
  }
}

/* ── Update Job Status (OPEN, MATCHED, COMPLETED, CLOSED) ──── */
export async function updateJobStatus(
  jobId: string,
  rawStatus: unknown
): Promise<JobActionResult> {
  const parseResult = JobStatusSchema.safeParse(rawStatus);
  if (!parseResult.success) {
    return { success: false, error: "Invalid status" };
  }

  const userId = await getFastAuthUserId();
  if (!userId) return { success: false, error: "Unauthorized" };
  const user = { id: userId };

  try {
    const job = await prisma.job.findUnique({ where: { id: jobId } });
    if (!job) return { success: false, error: "Job not found" };
    if (job.recruiterId !== user.id) return { success: false, error: "Not authorized to edit this job" };

    const newStatus = parseResult.data;
    const allowedTransitions: Record<string, string[]> = {
      OPEN: ["OPEN", "MATCHED", "COMPLETED", "CLOSED"],
      MATCHED: ["OPEN", "MATCHED", "COMPLETED", "CLOSED"],
      COMPLETED: ["COMPLETED", "CLOSED"],
      CLOSED: ["CLOSED", "OPEN"],
    };
    if (!allowedTransitions[job.status]?.includes(newStatus)) {
      return { success: false, error: `Cannot change job status from ${job.status} to ${newStatus}.` };
    }

    await prisma.$transaction(async (db) => {
      await db.job.update({
        where: { id: jobId },
        data: { status: newStatus },
      });
      if (newStatus === "COMPLETED") {
        await db.application.updateMany({
          where: { jobId, status: "ACCEPTED" },
          data: { status: "COMPLETED" },
        });
      }
    });

    revalidatePath("/dashboard");
    revalidatePath("/jobs");
    revalidatePath(`/jobs/${jobId}`);
    return { success: true };
  } catch {
    return { success: false, error: "Failed to update job status" };
  }
}

/* ── Delete a Job ─────────────────────────────────────────── */
export async function deleteJob(jobId: string): Promise<JobActionResult> {
  const userId = await getFastAuthUserId();
  if (!userId) {
    return { success: false, error: "Unauthorized: Please log in to delete this job." };
  }
  const user = { id: userId };

  try {
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      select: { id: true, recruiterId: true, title: true },
    });

    if (!job) {
      return { success: false, error: "Job not found or already deleted." };
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { id: true, role: true },
    });

    const isOwner = job.recruiterId === user.id;
    const isAdmin = dbUser?.role === "ADMIN";

    if (!isOwner && !isAdmin) {
      return { success: false, error: "Not authorized to delete this job." };
    }

    // Safely delete or disassociate relations within a transaction
    await prisma.$transaction(async (tx) => {
      // Collect worker IDs whose reviews will be removed so ratings stay accurate
      const affectedReviews = await tx.review.findMany({
        where: { jobId },
        select: { targetUserId: true },
      });
      const affectedWorkerIds = Array.from(new Set(affectedReviews.map((r) => r.targetUserId)));

      // 1. Delete associated applications
      await tx.application.deleteMany({
        where: { jobId },
      });

      // 2. Delete associated reviews
      await tx.review.deleteMany({
        where: { jobId },
      });

      // Recalculate rating & reviewCount for affected workers
      for (const workerId of affectedWorkerIds) {
        const remaining = await tx.review.findMany({
          where: { targetUserId: workerId },
          select: { rating: true },
        });
        const reviewCount = remaining.length;
        const avgRating =
          reviewCount > 0
            ? Number((remaining.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1))
            : 0;
        await tx.workerProfile.updateMany({
          where: { userId: workerId },
          data: { rating: avgRating, reviewCount },
        });
      }

      // 3. Clear jobId from conversations
      await tx.conversation.updateMany({
        where: { jobId },
        data: { jobId: null },
      });

      // 4. Clear jobId from transactions
      await tx.transaction.updateMany({
        where: { jobId },
        data: { jobId: null },
      });

      // 5. Delete the job record
      await tx.job.delete({
        where: { id: jobId },
      });
    });

    revalidatePath("/dashboard");
    revalidatePath("/jobs");
    revalidatePath(`/jobs/${jobId}`);
    revalidatePath("/admin");
    revalidatePath("/");

    return { success: true, jobId };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : "Failed to delete job";
    console.error("[deleteJob] Database error:", errorMsg, err);
    return { success: false, error: errorMsg };
  }
}

/* ── Recruiter Updates Application Status (ACCEPT / DECLINE) ── */
export async function updateApplicationStatus(
  applicationId: string,
  status: "ACCEPTED" | "DECLINED"
): Promise<JobActionResult> {
  const userId = await getFastAuthUserId();
  if (!userId) return { success: false, error: "Unauthorized" };
  const user = { id: userId };

  try {
    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      select: {
        id: true,
        jobId: true,
        workerId: true,
        status: true,
        proposedRate: true,
        job: {
          select: {
            id: true,
            title: true,
            category: true,
            address: true,
            budget: true,
            status: true,
            recruiterId: true,
            recruiter: {
              select: {
                email: true,
                phone: true,
                recruiterProfile: {
                  select: { name: true, businessName: true },
                },
              },
            },
          },
        },
        worker: {
          select: {
            email: true,
            workerProfile: {
              select: { name: true },
            },
          },
        },
      },
    });

    if (!application) {
      return { success: false, error: "Application not found" };
    }

    if (application.job.recruiterId !== user.id) {
      return { success: false, error: "You can only manage applicants for your own jobs." };
    }

    if (application.job.status === "COMPLETED" || application.job.status === "CLOSED") {
      return { success: false, error: "Cannot change applications on a completed or closed job." };
    }

    if (application.status === "COMPLETED") {
      return { success: false, error: "Completed applications cannot be modified." };
    }

    await prisma.$transaction(async (db) => {
      await db.application.update({
        where: { id: applicationId },
        data: { status },
      });

      if (status === "ACCEPTED" && application.job.status === "OPEN") {
        await db.job.update({
          where: { id: application.jobId },
          data: { status: "MATCHED" },
        });
      } else if (status === "DECLINED" && application.job.status === "MATCHED") {
        const remainingAccepted = await db.application.count({
          where: {
            jobId: application.jobId,
            status: "ACCEPTED",
            id: { not: applicationId },
          },
        });
        if (remainingAccepted === 0) {
          await db.job.update({
            where: { id: application.jobId },
            data: { status: "OPEN" },
          });
        }
      }
    });

    if (status === "ACCEPTED") {
      after(async () => {
        await Promise.allSettled([
          sendHiredEmail({
            workerEmail: application.worker.email,
            workerName:
              application.worker.workerProfile?.name ||
              application.worker.email.split("@")[0],
            jobTitle: application.job.title,
            category: application.job.category,
            location: application.job.address,
            budgetOrRate: application.proposedRate ?? application.job.budget,
            recruiterName:
              application.job.recruiter.recruiterProfile?.name ||
              application.job.recruiter.email.split("@")[0],
            recruiterBusiness:
              application.job.recruiter.recruiterProfile?.businessName,
            recruiterEmail: application.job.recruiter.email,
            recruiterPhone: application.job.recruiter.phone,
          }),
          prisma.notification.create({
            data: {
              userId: application.workerId,
              type: "APPLICATION_STATUS",
              title: "Application Accepted! 🎉",
              titleNe: "आवेदन स्वीकृत भयो! 🎉",
              message: `Your application for "${application.job.title}" has been accepted! You can now coordinate directly.`,
              messageNe: `"${application.job.title}" को लागि तपाईंको आवेदन स्वीकृत भयो! अब प्रत्यक्ष कुरा गर्न सक्नुहुन्छ।`,
              link: "/dashboard",
              isRead: false,
            },
          }),
        ]);
      });
    } else if (status === "DECLINED") {
      after(async () => {
        await prisma.notification
          .create({
            data: {
              userId: application.workerId,
              type: "APPLICATION_STATUS",
              title: "Application Update",
              titleNe: "आवेदन जानकारी",
              message: `Your application status for "${application.job.title}" was updated to declined.`,
              messageNe: `"${application.job.title}" को लागि तपाईंको आवेदन अस्वीकृत भयो।`,
              link: "/dashboard",
              isRead: false,
            },
          })
          .catch(() => {});
      });
    }

    revalidatePath("/dashboard");
    revalidatePath("/jobs");
    revalidatePath(`/jobs/${application.jobId}`);
    return { success: true };
  } catch (err) {
    console.error("Update application status error:", err);
    return { success: false, error: "Failed to update application status" };
  }
}


/* ── Fetch Public Jobs with Filters ────────────────────────── */
export async function getJobs(filters?: {
  search?: string;
  category?: string;
  district?: string;
  urgency?: string;
  sort?: string;
}) {
  const where: Prisma.JobWhereInput = {
    status: "OPEN",
  };

  if (filters?.category && filters.category !== "ALL") {
    where.category = filters.category;
  }

  if (filters?.urgency && filters.urgency !== "ALL") {
    where.urgency = filters.urgency as Prisma.EnumUrgencyLevelFilter<"Job">;
  }

  if (filters?.district && filters.district !== "ALL") {
    where.address = {
      contains: filters.district,
      mode: "insensitive",
    };
  }

  if (filters?.search && filters.search.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { address: { contains: q, mode: "insensitive" } },
    ];
  }

  let orderBy: Prisma.JobOrderByWithRelationInput = { createdAt: "desc" };
  if (filters?.sort === "budget_high") {
    orderBy = { budget: "desc" };
  } else if (filters?.sort === "budget_low") {
    orderBy = { budget: "asc" };
  }

  const userId = await getFastAuthUserId();
  const user = userId ? { id: userId } : null;

  try {
    const jobs = await prisma.job.findMany({
      where,
      orderBy,
      take: 100,
      include: {
        recruiter: {
          select: {
            id: true,
            recruiterProfile: {
              select: {
                name: true,
                businessName: true,
                profilePhotoUrl: true,
              },
            },
          },
        },
        applications: {
          select: {
            id: true,
            workerId: true,
          },
        },
      },
    });

    const nowMs = Date.now();
    const sanitized = jobs.map((job) => {
      const boostActive =
        job.isBoosted &&
        !!job.boostedUntil &&
        new Date(job.boostedUntil).getTime() > nowMs;
      return {
        ...job,
        isBoosted: boostActive,
        recruiter: {
          ...job.recruiter,
          email: "",
        },
        applications: job.applications.map((a) => ({
          id: a.id,
          workerId: user && a.workerId === user.id ? a.workerId : "",
        })),
      };
    });

    if (!filters?.sort || filters.sort === "newest") {
      sanitized.sort((a, b) => Number(b.isBoosted) - Number(a.isBoosted));
    }

    return sanitized;
  } catch (err) {
    console.error("Failed to fetch jobs:", err);
    return [];
  }
}

/* ── Apply to a Job ────────────────────────────────────────── */
export async function applyToJob(input: {
  jobId: string;
  coverNote?: string;
  proposedRate?: number | null;
  audioUrl?: string | null;
}): Promise<JobActionResult> {
  const parseResult = CreateApplicationSchema.safeParse(input);
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid application input.",
    };
  }

  const user = await getFastAuthUser();
  if (!user) {
    return { success: false, error: "Please log in to apply for this job." };
  }

  const { jobId, coverNote, proposedRate, audioUrl } = parseResult.data;

  try {
    // Run pre-checks concurrently to minimize round-trips
    const [job, dbUser, existing] = await Promise.all([
      prisma.job.findUnique({
        where: { id: jobId },
        select: { id: true, recruiterId: true, status: true },
      }),
      prisma.user.findUnique({
        where: { id: user.id },
        include: { workerProfile: true },
      }),
      prisma.application.findUnique({
        where: {
          jobId_workerId: {
            jobId,
            workerId: user.id,
          },
        },
      }),
    ]);

    if (!job) {
      return { success: false, error: "Job not found." };
    }

    if (dbUser && dbUser.role !== "WORKER") {
      return {
        success: false,
        error: "Only worker accounts can apply for jobs.",
      };
    }

    if (job.status !== "OPEN") {
      return { success: false, error: "This job is no longer accepting applications." };
    }

    if (job.recruiterId === user.id) {
      return { success: false, error: "You cannot apply to your own posted job." };
    }

    if (existing) {
      return { success: false, error: "You have already applied for this job." };
    }

    let activeUser = dbUser;
    if (!activeUser) {
      const name = (typeof user.user_metadata?.name === "string" ? user.user_metadata.name : null) || user.email?.split("@")[0] || "Worker";
      activeUser = await prisma.user.create({
        data: {
          id: user.id,
          email: user.email!,
          role: "WORKER",
          workerProfile: {
            create: { name, skills: [] },
          },
        },
        include: { workerProfile: true },
      });
    }

    await prisma.application.create({
      data: {
        jobId,
        workerId: user.id,
        coverNote: coverNote?.trim() || null,
        audioUrl: audioUrl?.trim() || null,
        proposedRate: proposedRate ?? null,
        status: "APPLIED",
      },
    });

    after(async () => {
      await prisma.notification
        .create({
          data: {
            userId: job.recruiterId,
            type: "JOB_APPLICATION",
            title: "New Job Applicant! 💼",
            titleNe: "नयाँ कामदारको आवेदन! 💼",
            message: `${activeUser?.workerProfile?.name || "A worker"} applied for your job with proposed rate Rs. ${proposedRate || "Negotiable"}.`,
            messageNe: `${activeUser?.workerProfile?.name || "कामदार"} ले तपाईंको कामको लागि रु. ${proposedRate || "सहमति अनुसार"} मा आवेदन दिनुभयो।`,
            link: "/dashboard",
            isRead: false,
          },
        })
        .catch(() => {});
    });

    revalidatePath("/jobs");
    revalidatePath("/dashboard");

    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Application error";
    console.error("Apply to job error:", msg);
    return { success: false, error: "Failed to submit application. Please try again." };
  }
}

/* ── Get Applied Job IDs for Current User ──────────────────── */
export async function getAppliedJobIds(): Promise<string[]> {
  const userId = await getFastAuthUserId();
  if (!userId) return [];

  try {
    const applications = await prisma.application.findMany({
      where: { workerId: userId },
      select: { jobId: true },
    });
    return applications.map((a) => a.jobId);
  } catch {
    return [];
  }
}

/* ── Fetch Real Field Logs for Home Notebook ──────────────── */
export type FieldLogItem = {
  time: string;
  category: string;
  title: string;
  titleNe: string;
  location: string;
  fee: string;
  status: string;
  notes: string;
};

export async function getRealFieldLogs(): Promise<FieldLogItem[]> {
  try {
    const jobs = await prisma.job.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        applications: {
          where: { status: "ACCEPTED" },
          select: { proposedRate: true },
        },
      },
    });

    return jobs.map((job) => {
      const created = new Date(job.createdAt);
      const now = new Date();
      const isToday = created.toDateString() === now.toDateString();
      const yesterday = new Date();
      yesterday.setDate(now.getDate() - 1);
      const isYesterday = yesterday.toDateString() === created.toDateString();

      let timeStr: string;
      if (isToday) {
        timeStr = created.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      } else if (isYesterday) {
        timeStr = "Yesterday";
      } else {
        timeStr = created.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      }

      const acceptedApp = job.applications[0];
      const feeAmount = acceptedApp?.proposedRate || job.budget;
      const fee = feeAmount ? `NPR ${feeAmount.toLocaleString()}` : "NPR 1,200";

      let cleanLocation = "Kathmandu";
      if (job.address) {
        const parts = job.address.split(",").map((p) => p.trim()).filter(Boolean);
        cleanLocation = parts.slice(0, 2).join(", ");
      }

      let titleNe = job.title;
      const lower = job.title.toLowerCase();
      if (lower.includes("fridge")) {
        titleNe = "फ्रिज मर्मतका लागि इलेक्ट्रीसियन";
      } else if (lower.includes("painting")) {
        titleNe = "क्याफेको लागि एनिमे थिम भित्ते चित्रकला";
      } else if (lower.includes("teacher") || lower.includes("science")) {
        titleNe = "कक्षा १० को लागि विज्ञान र गणित शिक्षक";
      } else if (lower.includes("plumber") || lower.includes("sink")) {
        titleNe = "भान्साको सिंक ड्रेन सफाइ तथा मर्मत";
      } else if (lower.includes("toilet") || lower.includes("cleaner")) {
        titleNe = "शौचालय तथा बाथरुम विशेष सरसफाइ";
      } else if (lower.includes("electrician")) {
        titleNe = "विद्युत् तथा टिभी उपकरण मर्मत";
      } else if (lower.includes("software")) {
        titleNe = "डिजिटल सफ्टवेयर अपडेट सेवा";
      }

      return {
        time: timeStr,
        category: job.category || "General",
        title: job.title,
        titleNe,
        location: cleanLocation,
        fee,
        status: job.status === "COMPLETED" ? "Completed" : job.status === "MATCHED" ? "Matched" : "Dispatched",
        notes: job.description ? (job.description.length > 85 ? job.description.slice(0, 85) + "..." : job.description) : "On-site service completed.",
      };
    });
  } catch (err) {
    console.error("Error fetching real field logs:", err);
    return [];
  }
}

/* ── Fetch Single Job by ID (for /jobs/[id]) ─────────────────── */
const getJobByIdCached = cache(async (jobId: string) => {
  try {
    const userId = await getFastAuthUserId();
    const user = userId ? { id: userId } : null;

    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: {
        recruiter: {
          select: {
            id: true,
            email: true,
            phone: true,
            phoneVerified: true,
            createdAt: true,
            recruiterProfile: {
              select: {
                name: true,
                businessName: true,
                profilePhotoUrl: true,
                address: true,
                kycStatus: true,
              },
            },
            _count: {
              select: {
                postedJobs: true,
                reviewsReceived: true,
              },
            },
          },
        },
        applications: {
          select: {
            id: true,
            workerId: true,
            status: true,
            proposedRate: true,
            createdAt: true,
            worker: {
              select: {
                id: true,
                email: true,
                workerProfile: {
                  select: {
                    name: true,
                    profilePhotoUrl: true,
                    rating: true,
                    skills: true,
                  },
                },
              },
            },
          },
        },
        reviews: {
          include: {
            author: {
              select: {
                id: true,
                email: true,
                workerProfile: { select: { name: true, profilePhotoUrl: true } },
                recruiterProfile: { select: { name: true, profilePhotoUrl: true } },
              },
            },
          },
        },
      },
    });

    if (!job) return null;

    const hasApplied = user ? job.applications.some((app) => app.workerId === user.id) : false;
    const isOwner = user ? job.recruiterId === user.id : false;
    const currentDbUser = user
      ? await prisma.user.findUnique({
          where: { id: user.id },
          select: { role: true },
        })
      : null;

    const boostActive =
      job.isBoosted &&
      !!job.boostedUntil &&
      new Date(job.boostedUntil).getTime() > Date.now();

    const sanitizedJob = {
      ...job,
      isBoosted: boostActive,
      recruiter: {
        ...job.recruiter,
        email: isOwner ? job.recruiter.email : "",
        phone: user ? job.recruiter.phone : null,
      },
      applications: job.applications.map((app) =>
        isOwner || (user && app.workerId === user.id)
          ? {
              ...app,
              worker: {
                ...app.worker,
                email: isOwner ? app.worker.email : "",
              },
            }
          : {
              id: app.id,
              workerId: "",
              status: "APPLIED" as const,
              proposedRate: null,
              createdAt: app.createdAt,
              worker: {
                id: "",
                email: "",
                workerProfile: null,
              },
            }
      ),
      reviews: job.reviews.map((rev) => ({
        ...rev,
        author: {
          ...rev.author,
          email: "",
        },
      })),
    };

    return {
      job: sanitizedJob,
      hasApplied,
      isOwner,
      currentUserId: user?.id || null,
      currentUserRole: currentDbUser?.role || null,
    };
  } catch (err) {
    console.error("Error fetching job by ID:", err);
    return null;
  }
});

export async function getJobById(jobId: string) {
  return getJobByIdCached(jobId);
}

/* ── Direct Hire Request from Worker Profile ───────────────── */
export async function requestDirectHire(input: {
  workerId: string;
  jobId?: string;
  title?: string;
  category?: string;
  description?: string;
  budget?: number;
  address?: string;
  scheduledTime?: string;
}): Promise<JobActionResult> {
  const user = await getFastAuthUser();
  if (!user) {
    return { success: false, error: "Please log in to hire this worker." };
  }

  if (user.id === input.workerId) {
    return { success: false, error: "You cannot hire yourself." };
  }

  if (input.budget !== undefined && (!Number.isFinite(input.budget) || input.budget <= 0)) {
    return { success: false, error: "Offer budget must be a positive amount." };
  }

  try {
    const caller = await prisma.user.findUnique({
      where: { id: user.id },
      select: { role: true },
    });

    if (caller?.role === "WORKER") {
      return {
        success: false,
        error: "Worker accounts cannot hire or post jobs. Only recruiter accounts can recruit.",
      };
    }

    // Verify worker exists
    const worker = await prisma.user.findUnique({
      where: { id: input.workerId },
      include: { workerProfile: true },
    });

    if (!worker || worker.role !== "WORKER") {
      return { success: false, error: "Worker not found." };
    }

    let targetJobId = input.jobId;
    let targetJobTitle = input.title?.trim() || "Gig Work";

    if (targetJobId) {
      const existingJob = await prisma.job.findUnique({
        where: { id: targetJobId },
        select: { id: true, recruiterId: true, status: true, title: true },
      });
      if (!existingJob || existingJob.recruiterId !== user.id) {
        return { success: false, error: "Job listing not found or unauthorized." };
      }
      if (existingJob.status !== "OPEN") {
        return { success: false, error: "You can only send direct hire offers for OPEN jobs." };
      }
      targetJobTitle = existingJob.title;
    } else {
      if (!input.title?.trim() || !input.category?.trim()) {
        return { success: false, error: "Please provide a job title and category." };
      }

      // Ensure User and RecruiterProfile exist
      let dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        include: { recruiterProfile: true },
      });

      if (!dbUser) {
        dbUser = await prisma.user.create({
          data: {
            id: user.id,
            email: user.email!,
            role: "RECRUITER",
            recruiterProfile: {
              create: {
                name: (typeof user.user_metadata?.name === "string" ? user.user_metadata.name : null) || user.email?.split("@")[0] || "Recruiter",
                address: input.address || "Kathmandu",
              },
            },
          },
          include: { recruiterProfile: true },
        });
      } else if (!dbUser.recruiterProfile) {
        await prisma.recruiterProfile.create({
          data: {
            userId: user.id,
            name: (typeof user.user_metadata?.name === "string" ? user.user_metadata.name : null) || user.email?.split("@")[0] || "Recruiter",
            address: input.address || "Kathmandu",
          },
        });
      }

      const defaultLat = 27.7172;
      const defaultLng = 85.324;

      const newJob = await prisma.job.create({
        data: {
          recruiterId: user.id,
          title: input.title.trim(),
          description: input.description?.trim() || `Direct hire request for ${worker.workerProfile?.name || "worker"}. Time: ${input.scheduledTime || "Flexible"}`,
          category: input.category,
          urgency: "HIGH",
          budget: input.budget || worker.workerProfile?.hourlyRate || null,
          latitude: worker.workerProfile?.latitude || defaultLat,
          longitude: worker.workerProfile?.longitude || defaultLng,
          address: input.address?.trim() || worker.workerProfile?.address || "Kathmandu, Nepal",
          status: "OPEN",
        },
      });

      targetJobId = newJob.id;
    }

    // Create or reopen application for this worker
    const existingApp = await prisma.application.findUnique({
      where: {
        jobId_workerId: {
          jobId: targetJobId,
          workerId: input.workerId,
        },
      },
    });

    if (existingApp) {
      if (existingApp.status !== "DECLINED") {
        return {
          success: false,
          error: "A hire offer or application already exists between this worker and job.",
        };
      }
      await prisma.application.update({
        where: { id: existingApp.id },
        data: {
          status: "APPLIED",
          proposedRate: input.budget || existingApp.proposedRate,
          coverNote: `Direct gig offer from ${(typeof user.user_metadata?.name === "string" ? user.user_metadata.name : null) || user.email?.split("@")[0]}`,
        },
      });
    } else {
      await prisma.application.create({
        data: {
          jobId: targetJobId,
          workerId: input.workerId,
          proposedRate: input.budget || null,
          coverNote: `Direct gig offer from ${(typeof user.user_metadata?.name === "string" ? user.user_metadata.name : null) || user.email?.split("@")[0]}`,
          status: "APPLIED",
        },
      });
    }

    after(async () => {
      await prisma.notification
        .create({
          data: {
            userId: input.workerId,
            type: "JOB_APPLICATION",
            title: "⚡ Direct Gig Offer Received!",
            titleNe: "⚡ प्रत्यक्ष कामको प्रस्ताव प्राप्त भयो!",
            message: `A recruiter has sent you a direct booking request for "${targetJobTitle}" (Rs. ${input.budget || "Negotiable"}).`,
            messageNe: `तपाईंलाई "${targetJobTitle}" को लागि प्रत्यक्ष प्रस्ताव आएको छ (रु. ${input.budget || "सहमति अनुसार"})।`,
            link: "/dashboard",
            isRead: false,
          },
        })
        .catch(() => {});
    });

    revalidatePath("/dashboard");
    revalidatePath("/jobs");
    revalidatePath(`/workers/${input.workerId}`);

    return { success: true, jobId: targetJobId };
  } catch (err) {
    console.error("Direct hire error:", err);
    return { success: false, error: "Failed to dispatch direct hire request." };
  }
}

/* ── Feature 10: Worker Safety Check-In ("I've Arrived" / "Job Done") ── */
export async function workerSafetyCheckIn(input: {
  applicationId: string;
  action: "ARRIVED" | "DONE";
  emergencyContactPhone?: string;
}): Promise<{
  success: boolean;
  error?: string;
  checkedInAt?: string;
  checkedOutAt?: string;
}> {
  const userId = await getFastAuthUserId();
  if (!userId) {
    return { success: false, error: "Not authenticated" };
  }
  const user = { id: userId };

  try {
    const app = await prisma.application.findUnique({
      where: { id: input.applicationId },
      include: {
        job: {
          select: {
            id: true,
            title: true,
            address: true,
            recruiterId: true,
          },
        },
        worker: {
          select: {
            workerProfile: { select: { name: true } },
            email: true,
          },
        },
      },
    });

    if (!app || app.workerId !== user.id) {
      return { success: false, error: "Application not found or unauthorized." };
    }
    if (app.status !== "ACCEPTED" && app.status !== "COMPLETED") {
      return { success: false, error: "Safety check-in is only available for accepted gigs." };
    }

    const now = new Date();
    const workerName = app.worker.workerProfile?.name || app.worker.email.split("@")[0];
    const timeLabel = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

    const updated = await prisma.application.update({
      where: { id: app.id },
      data:
        input.action === "ARRIVED"
          ? {
              workerCheckedInAt: now,
              ...(input.emergencyContactPhone
                ? { emergencyContactPhone: input.emergencyContactPhone.trim() }
                : {}),
            }
          : {
              workerCheckedOutAt: now,
              ...(input.emergencyContactPhone
                ? { emergencyContactPhone: input.emergencyContactPhone.trim() }
                : {}),
            },
      select: {
        workerCheckedInAt: true,
        workerCheckedOutAt: true,
      },
    });

    after(async () => {
      await prisma.notification
        .create({
          data: {
            userId: app.job.recruiterId,
            type: "SYSTEM",
            title:
              input.action === "ARRIVED"
                ? `📍 ${workerName} has arrived`
                : `✅ ${workerName} checked out safely`,
            titleNe:
              input.action === "ARRIVED"
                ? `📍 ${workerName} कार्यस्थलमा आइपुग्नुभयो`
                : `✅ ${workerName} ले काम सुरक्षित सम्पन्न गर्नुभयो`,
            message:
              input.action === "ARRIVED"
                ? `${workerName} checked in at ${app.job.address} (${timeLabel}) for "${app.job.title}".`
                : `${workerName} marked safety check-out as Job Done (${timeLabel}) for "${app.job.title}".`,
            messageNe:
              input.action === "ARRIVED"
                ? `${workerName} "${app.job.title}" को लागि ${timeLabel} मा आइपुग्नुभयो।`
                : `${workerName} ले "${app.job.title}" को काम ${timeLabel} मा सम्पन्न चिन्ह लगाउनुभयो।`,
            link: "/dashboard",
            isRead: false,
          },
        })
        .catch(() => {});
    });

    revalidatePath("/dashboard");
    return {
      success: true,
      checkedInAt: updated.workerCheckedInAt?.toISOString(),
      checkedOutAt: updated.workerCheckedOutAt?.toISOString(),
    };
  } catch (err) {
    console.error("Safety check-in error:", err);
    return { success: false, error: "Failed to record safety check-in." };
  }
}
