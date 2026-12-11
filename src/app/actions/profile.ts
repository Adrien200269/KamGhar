"use server";

import { revalidatePath } from "next/cache";
import { ApplicationStatus, JobStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

const WorkerOnboardingInputSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  bio: z.string().max(1000).optional().default(""),
  skills: z.array(z.string().min(1).max(60)).min(1, "Please select at least one skill"),
  hourlyRate: z.number().positive("Hourly rate must be positive").nullable(),
  address: z.string().min(2, "Please provide your address").max(255),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  profilePhotoUrl: z.string().max(500).nullable().optional(),
});

const RecruiterOnboardingInputSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  bio: z.string().max(1000).optional(),
  businessName: z.string().min(2, "Please provide your name or business name").max(150),
  address: z.string().min(2, "Please provide your address").max(255),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  profilePhotoUrl: z.string().max(500).nullable().optional(),
});

function normalizeNepaliPhone(raw: string): string {
  const cleaned = raw.replace(/[\s-]/g, "");
  if (!cleaned) return "";
  return cleaned.startsWith("+") ? cleaned : `+977${cleaned.replace(/^0/, "")}`;
}

function isSafeImageRef(url?: string | null): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export type ProfileActionResult = {
  success: boolean;
  error?: string;
};


/* ── Complete Worker Onboarding ─────────────────────────────── */
export async function completeWorkerOnboarding(data: {
  name?: string;
  bio: string;
  skills: string[];
  hourlyRate: number | null;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  profilePhotoUrl?: string | null;
}): Promise<ProfileActionResult> {
  const parsed = WorkerOnboardingInputSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid onboarding data." };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Not authenticated" };

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { role: true },
    });
    if (dbUser && dbUser.role !== "WORKER") {
      return { success: false, error: "Only worker accounts can complete worker onboarding." };
    }

    const v = parsed.data;
    const fallbackName = v.name?.trim() || user.user_metadata?.name || user.email?.split("@")[0] || "Worker";
    await prisma.workerProfile.upsert({
      where: { userId: user.id },
      update: {
        ...(v.name?.trim() ? { name: v.name.trim() } : {}),
        bio: v.bio || null,
        skills: v.skills,
        hourlyRate: v.hourlyRate,
        address: v.address || null,
        ...(v.latitude !== undefined ? { latitude: v.latitude } : {}),
        ...(v.longitude !== undefined ? { longitude: v.longitude } : {}),
        ...(v.profilePhotoUrl !== undefined ? { profilePhotoUrl: v.profilePhotoUrl || null } : {}),
      },
      create: {
        userId: user.id,
        name: fallbackName,
        bio: v.bio || null,
        skills: v.skills,
        hourlyRate: v.hourlyRate,
        address: v.address || null,
        latitude: v.latitude ?? null,
        longitude: v.longitude ?? null,
        profilePhotoUrl: v.profilePhotoUrl || null,
      },
    });
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Database error";
    return { success: false, error: msg };
  }
}

/* ── Complete Recruiter Onboarding ──────────────────────────── */
export async function completeRecruiterOnboarding(data: {
  name?: string;
  bio?: string;
  businessName: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  profilePhotoUrl?: string | null;
}): Promise<ProfileActionResult> {
  const parsed = RecruiterOnboardingInputSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid onboarding data." };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Not authenticated" };

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { role: true },
    });
    if (dbUser && dbUser.role !== "RECRUITER") {
      return { success: false, error: "Only recruiter accounts can complete recruiter onboarding." };
    }

    const v = parsed.data;
    const fallbackName = v.name?.trim() || user.user_metadata?.name || user.email?.split("@")[0] || "Recruiter";
    await prisma.recruiterProfile.upsert({
      where: { userId: user.id },
      update: {
        ...(v.name?.trim() ? { name: v.name.trim() } : {}),
        businessName: v.businessName || null,
        address: v.address || null,
        ...(v.latitude !== undefined ? { latitude: v.latitude } : {}),
        ...(v.longitude !== undefined ? { longitude: v.longitude } : {}),
        ...(v.profilePhotoUrl !== undefined ? { profilePhotoUrl: v.profilePhotoUrl || null } : {}),
      },
      create: {
        userId: user.id,
        name: fallbackName,
        businessName: v.businessName || null,
        address: v.address || null,
        latitude: v.latitude ?? null,
        longitude: v.longitude ?? null,
        profilePhotoUrl: v.profilePhotoUrl || null,
      },
    });
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Database error";
    return { success: false, error: msg };
  }
}

/* ── Update Profile Settings (Photo, Phone, Details) ────────── */
export async function updateUserProfileSettings(data: {
  name?: string;
  phone?: string;
  profilePhotoUrl?: string;
  address?: string;
  bio?: string;
  hourlyRate?: number | null;
  skills?: string[];
  businessName?: string;
}): Promise<ProfileActionResult> {
  const supabase = await createClient();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) return { success: false, error: "Not authenticated" };

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      include: { workerProfile: true, recruiterProfile: true },
    });

    if (!dbUser) return { success: false, error: "User not found" };

    if (data.hourlyRate !== undefined && data.hourlyRate !== null && (!Number.isFinite(data.hourlyRate) || data.hourlyRate <= 0)) {
      return { success: false, error: "Hourly rate must be a positive number." };
    }
    if (!isSafeImageRef(data.profilePhotoUrl)) {
      return { success: false, error: "Invalid profile photo URL." };
    }

    // Update phone on User model if provided (normalize consistently and reset verification if changed/cleared)
    if (data.phone !== undefined) {
      const normalized = data.phone.trim() ? normalizeNepaliPhone(data.phone) : "";
      if (normalized) {
        const currentNormalized = dbUser.phone ? normalizeNepaliPhone(dbUser.phone) : "";
        if (normalized !== currentNormalized) {
          const existing = await prisma.user.findFirst({
            where: {
              phone: normalized,
              NOT: { id: user.id },
            },
          });
          if (existing) {
            return {
              success: false,
              error: "This phone number is already in use by another account.",
            };
          }
          await prisma.user.update({
            where: { id: user.id },
            data: { phone: normalized, phoneVerified: false },
          });
        }
      } else {
        await prisma.user.update({
          where: { id: user.id },
          data: { phone: null, phoneVerified: false },
        });
      }
    }

    const fallbackName = data.name?.trim() || user.user_metadata?.name || user.email?.split("@")[0] || "User";

    if (dbUser.role === "WORKER") {
      await prisma.workerProfile.upsert({
        where: { userId: user.id },
        update: {
          ...(data.name ? { name: data.name.trim() } : {}),
          ...(data.profilePhotoUrl !== undefined ? { profilePhotoUrl: data.profilePhotoUrl || null } : {}),
          ...(data.address !== undefined ? { address: data.address || null } : {}),
          ...(data.bio !== undefined ? { bio: data.bio || null } : {}),
          ...(data.hourlyRate !== undefined ? { hourlyRate: data.hourlyRate } : {}),
          ...(data.skills !== undefined ? { skills: data.skills } : {}),
        },
        create: {
          userId: user.id,
          name: fallbackName,
          profilePhotoUrl: data.profilePhotoUrl || null,
          address: data.address || null,
          bio: data.bio || null,
          hourlyRate: data.hourlyRate || null,
          skills: data.skills || [],
        },
      });
    } else {
      await prisma.recruiterProfile.upsert({
        where: { userId: user.id },
        update: {
          ...(data.name ? { name: data.name.trim() } : {}),
          ...(data.profilePhotoUrl !== undefined ? { profilePhotoUrl: data.profilePhotoUrl || null } : {}),
          ...(data.address !== undefined ? { address: data.address || null } : {}),
          ...(data.businessName !== undefined ? { businessName: data.businessName || null } : {}),
        },
        create: {
          userId: user.id,
          name: fallbackName,
          profilePhotoUrl: data.profilePhotoUrl || null,
          address: data.address || null,
          businessName: data.businessName || null,
        },
      });
    }

    revalidatePath("/dashboard");
    revalidatePath("/workers");
    return { success: true };
  } catch (err) {
    console.error("Update profile error:", err);
    return { success: false, error: err instanceof Error ? err.message : "Failed to update profile." };
  }
}

/* ── Change Account Password ───────────────────────────────── */
export async function changeAccountPassword(
  currentPassword: string,
  newPassword: string
): Promise<ProfileActionResult> {
  const supabase = await createClient();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user || !user.email) return { success: false, error: "Not authenticated" };

  if (!currentPassword?.trim()) {
    return { success: false, error: "Current password is required." };
  }

  if (!newPassword || newPassword.length < 6) {
    return { success: false, error: "New password must be at least 6 characters long." };
  }

  if (currentPassword === newPassword) {
    return { success: false, error: "New password cannot be the same as your current password." };
  }

  // Verify current password first
  const { error: signInErr } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });

  if (signInErr) {
    return { success: false, error: "Current password is incorrect." };
  }

  // Update password on current user session
  const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
  if (updateErr) {
    return { success: false, error: updateErr.message };
  }

  return { success: true };
}

/* ── Upload Worker CV ──────────────────────────────────────── */
export async function uploadWorkerCV(
  formData: FormData
): Promise<ProfileActionResult & { cvUrl?: string }> {
  const supabase = await createClient();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) return { success: false, error: "Not authenticated" };

  const file = formData.get("cv") as File | null;
  if (!file) return { success: false, error: "No file provided" };
  if (file.type !== "application/pdf")
    return { success: false, error: "Only PDF files are allowed" };
  if (file.size > 5 * 1024 * 1024)
    return { success: false, error: "File must be smaller than 5 MB" };

  const workerProfile = await prisma.workerProfile.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });
  if (!workerProfile) {
    return { success: false, error: "Only worker accounts with a profile can upload a CV." };
  }

  const filePath = `${user.id}/cv.pdf`;
  const arrayBuffer = await file.arrayBuffer();

  const { error: uploadErr } = await supabase.storage
    .from("cvs")
    .upload(filePath, arrayBuffer, {
      contentType: "application/pdf",
      upsert: true,
    });

  if (uploadErr) {
    console.error("CV upload error:", uploadErr);
    return { success: false, error: uploadErr.message };
  }

  const { data: urlData } = supabase.storage.from("cvs").getPublicUrl(filePath);
  const cvUrl = urlData?.publicUrl;

  await prisma.workerProfile.update({
    where: { userId: user.id },
    data: { cvUrl },
  });

  revalidatePath("/dashboard");
  return { success: true, cvUrl };
}

/* ── Remove Worker CV ──────────────────────────────────────── */
export async function removeWorkerCV(): Promise<ProfileActionResult> {
  const supabase = await createClient();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) return { success: false, error: "Not authenticated" };

  const workerProfile = await prisma.workerProfile.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });
  if (!workerProfile) {
    return { success: false, error: "Worker profile not found." };
  }

  const filePath = `${user.id}/cv.pdf`;
  await supabase.storage.from("cvs").remove([filePath]);

  await prisma.workerProfile.update({
    where: { userId: user.id },
    data: { cvUrl: null },
  });

  revalidatePath("/dashboard");
  return { success: true };
}

/* ── Send Phone OTP ────────────────────────────────────────── */
export async function sendPhoneOtp(
  phone: string
): Promise<ProfileActionResult> {
  const supabase = await createClient();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) return { success: false, error: "Not authenticated" };

  // Normalise: ensure +977 country code for Nepal if no + prefix
  const normalisedPhone = normalizeNepaliPhone(phone);
  if (!normalisedPhone || normalisedPhone.length < 10) {
    return { success: false, error: "Please enter a valid Nepali mobile number." };
  }

  try {
    // Check uniqueness BEFORE dispatching SMS OTP
    const existing = await prisma.user.findFirst({
      where: { phone: normalisedPhone, NOT: { id: user.id } },
    });
    if (existing) {
      return { success: false, error: "This phone number is already in use by another account." };
    }

    const timeoutPromise = new Promise<{ error: { message: string } }>((resolve) =>
      setTimeout(
        () =>
          resolve({
            error: {
              message:
                "SMS gateway timed out (15s). Check your Textlocal Sender ID or provider credentials in Supabase.",
            },
          }),
        15000
      )
    );

    const otpPromise = supabase.auth.updateUser({
      phone: normalisedPhone,
    });

    const { error } = await Promise.race([otpPromise, timeoutPromise]);

    if (error) {
      console.error("Send OTP error:", error);
      let userMsg = error.message;
      if (error.message.includes("upstream request timeout") || error.message.includes("504")) {
        userMsg = "The SMS provider timed out. Please ensure your Textlocal Sender Name is set, or switch to Twilio.";
      }
      return { success: false, error: userMsg };
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { phone: normalisedPhone, phoneVerified: false },
    });

    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to dispatch SMS OTP.";
    return { success: false, error: msg };
  }
}

/* ── Verify Phone OTP ──────────────────────────────────────── */
export async function verifyPhoneOtp(
  phone: string,
  token: string
): Promise<ProfileActionResult> {
  const supabase = await createClient();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) return { success: false, error: "Not authenticated" };

  const normalisedPhone = normalizeNepaliPhone(phone);

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { phone: true },
    });
    if (!dbUser || dbUser.phone !== normalisedPhone) {
      return { success: false, error: "Phone number does not match the pending OTP request." };
    }
    const timeoutPromise = new Promise<{ error: { message: string } }>((resolve) =>
      setTimeout(
        () =>
          resolve({
            error: {
              message: "Verification timed out. Please try again.",
            },
          }),
        15000
      )
    );

    const verifyPromise = supabase.auth.verifyOtp({
      phone: normalisedPhone,
      token,
      type: "phone_change",
    });

    const { error } = await Promise.race([verifyPromise, timeoutPromise]);

    if (error) {
      return { success: false, error: error.message };
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { phoneVerified: true },
    });

    revalidatePath("/dashboard");
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Verification failed.";
    return { success: false, error: msg };
  }
}

/* ── Get current user + profile for dashboard ───────────────── */

const userWithProfileInclude = {
  workerProfile: true,
  recruiterProfile: true,
  postedJobs: {
    orderBy: { createdAt: "desc" as const },
    take: 20,
    include: {
      reviews: {
        select: {
          id: true,
          targetUserId: true,
          rating: true,
          comment: true,
          createdAt: true,
        },
      },
      applications: {
        orderBy: { createdAt: "desc" as const },
        include: {
          worker: {
            select: {
              id: true,
              email: true,
              phone: true,
              phoneVerified: true,
              workerProfile: {
                select: {
                  name: true,
                  bio: true,
                  skills: true,
                  hourlyRate: true,
                  rating: true,
                  reviewCount: true,
                  latitude: true,
                  longitude: true,
                  address: true,
                  profilePhotoUrl: true,
                  cvUrl: true,
                  kycStatus: true,
                },
              },
              _count: {
                select: {
                  reviewsReceived: true,
                  applications: {
                    where: {
                      OR: [
                        { status: ApplicationStatus.COMPLETED },
                        { status: ApplicationStatus.ACCEPTED, job: { status: JobStatus.COMPLETED } },
                      ],
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  applications: {
    orderBy: { createdAt: "desc" as const },
    take: 20,
    include: {
      job: {
        select: {
          id: true,
          title: true,
          description: true,
          address: true,
          latitude: true,
          longitude: true,
          status: true,
          budget: true,
          category: true,
          urgency: true,
          recruiter: {
            select: {
              id: true,
              email: true,
              phone: true,
              recruiterProfile: {
                select: {
                  name: true,
                  businessName: true,
                  address: true,
                  profilePhotoUrl: true,
                },
              },
            },
          },
          reviews: {
            select: {
              id: true,
              targetUserId: true,
              rating: true,
              comment: true,
              createdAt: true,
            },
          },
        },
      },
    },
  },
  reviewsReceived: {
    orderBy: { createdAt: "desc" as const },
    take: 10,
    include: {
      author: {
        select: {
          email: true,
          recruiterProfile: {
            select: {
              name: true,
              businessName: true,
              profilePhotoUrl: true,
            },
          },
        },
      },
      job: {
        select: {
          id: true,
          title: true,
          category: true,
        },
      },
    },
  },
  _count: {
    select: {
      applications: true,
      reviewsReceived: true,
    },
  },
};

export async function getCurrentUserProfile() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;

  let dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    include: userWithProfileInclude,
  });

  if (!dbUser && user.email) {
    const role = (user.user_metadata?.role as "WORKER" | "RECRUITER") || "WORKER";
    const name = user.user_metadata?.name || user.email.split("@")[0];
    try {
      dbUser = await prisma.user.create({
        data: {
          id: user.id,
          email: user.email,
          role,
          ...(role === "WORKER"
            ? { workerProfile: { create: { name, skills: [] } } }
            : { recruiterProfile: { create: { name } } }),
        },
        include: userWithProfileInclude,
      });
    } catch {
      // Fallback in case of race condition
      dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        include: userWithProfileInclude,
      });
    }
  }

  return dbUser;
}

/* ── Fetch Public Workers Directory ───────────────────────── */
export async function getPublicWorkers(filters?: {
  skill?: string;
  district?: string;
  search?: string;
  availableOnly?: boolean;
  verifiedOnly?: boolean;
}) {
  const where: Prisma.WorkerProfileWhereInput = {
    // Only genuine workers should appear in public directory, never admins or platform staff
    user: {
      role: "WORKER",
    },
    NOT: [
      { name: { contains: "admin", mode: "insensitive" } },
      { user: { role: "ADMIN" } },
      { user: { email: { contains: "admin", mode: "insensitive" } } },
    ],
  };

  if (filters?.skill && filters.skill !== "ALL") {
    where.skills = { has: filters.skill };
  }

  if (filters?.district && filters.district !== "ALL") {
    where.address = { contains: filters.district, mode: "insensitive" };
  }

  if (filters?.search && filters.search.trim()) {
    const q = filters.search.trim();
    where.AND = [
      {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { bio: { contains: q, mode: "insensitive" } },
          { address: { contains: q, mode: "insensitive" } },
        ],
      },
    ];
  }

  if (filters?.availableOnly) {
    where.isAvailableNow = true;
  }

  if (filters?.verifiedOnly) {
    where.kycStatus = "VERIFIED";
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  try {
    const workers = await prisma.workerProfile.findMany({
      where,
      orderBy: [
        { isFeatured: "desc" },
        { isAvailableNow: "desc" },
        { rating: "desc" },
        { createdAt: "desc" },
      ],
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            phone: true,
            phoneVerified: true,
            applications: {
              where: {
                OR: [
                  { status: ApplicationStatus.COMPLETED },
                  { status: ApplicationStatus.ACCEPTED, job: { status: "COMPLETED" } },
                ],
              },
              select: {
                id: true,
                updatedAt: true,
                job: {
                  select: {
                    id: true,
                    title: true,
                    category: true,
                    address: true,
                    budget: true,
                  },
                },
              },
              orderBy: { updatedAt: "desc" },
              take: 3,
            },
            reviewsReceived: {
              select: {
                id: true,
                rating: true,
                comment: true,
                createdAt: true,
                author: {
                  select: {
                    recruiterProfile: {
                      select: { name: true, businessName: true },
                    },
                  },
                },
                job: {
                  select: {
                    title: true,
                  },
                },
              },
              orderBy: { createdAt: "desc" },
              take: 3,
            },
            _count: {
              select: {
                applications: {
                  where: {
                    OR: [
                      { status: ApplicationStatus.COMPLETED },
                      { status: ApplicationStatus.ACCEPTED, job: { status: "COMPLETED" } },
                    ],
                  },
                },
                reviewsReceived: true,
              },
            },
          },
        },
      },
    });

    const nowMs = Date.now();
    const sanitized = workers.map((w) => {
      const activeFeatured =
        w.isFeatured &&
        !!w.featuredUntil &&
        new Date(w.featuredUntil).getTime() > nowMs;
      return {
        ...w,
        isFeatured: activeFeatured,
        user: {
          ...w.user,
          email: user ? w.user.email : "",
          phone: user ? w.user.phone : null,
          reviewsReceived: w.user.reviewsReceived.map((rev) => ({
            ...rev,
            author: {
              ...rev.author,
              email: "",
            },
          })),
        },
      };
    });

    sanitized.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
    return sanitized;
  } catch (err) {
    console.error("Failed to fetch workers:", err);
    return [];
  }
}

/* ── Toggle Worker Live Availability ("Available Now") ────────── */
export async function toggleWorkerAvailability(): Promise<ProfileActionResult & { isAvailableNow?: boolean }> {
  const supabase = await createClient();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) return { success: false, error: "Not authenticated" };

  try {
    const profile = await prisma.workerProfile.findUnique({
      where: { userId: user.id },
      select: { isAvailableNow: true },
    });

    if (!profile) return { success: false, error: "Worker profile not found." };

    const updated = await prisma.workerProfile.update({
      where: { userId: user.id },
      data: { isAvailableNow: !profile.isAvailableNow },
      select: { isAvailableNow: true },
    });

    revalidatePath("/dashboard");
    revalidatePath("/workers");
    return { success: true, isAvailableNow: updated.isAvailableNow };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to toggle status.";
    return { success: false, error: msg };
  }
}

const LiveLocationInputSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
});

/* ── Update Worker Live GPS Coordinates (Broadcast via Postgres Changes) ── */
export async function updateWorkerLiveLocation(coords: {
  latitude: number;
  longitude: number;
}): Promise<ProfileActionResult> {
  const parsed = LiveLocationInputSchema.safeParse(coords);
  if (!parsed.success) {
    return { success: false, error: "Invalid GPS coordinates." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();
  if (authErr || !user) return { success: false, error: "Not authenticated" };

  try {
    const existing = await prisma.workerProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    if (!existing) {
      return { success: false, error: "Worker profile not found." };
    }

    await prisma.workerProfile.update({
      where: { userId: user.id },
      data: {
        latitude: parsed.data.latitude,
        longitude: parsed.data.longitude,
      },
    });
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update live location.";
    return { success: false, error: msg };
  }
}

/* ── Update Worker Weekly Availability Schedule ────────────────── */
export async function updateWorkerAvailabilitySchedule(schedule: {
  days: string[];
  startTime: string;
  endTime: string;
  note?: string;
}): Promise<ProfileActionResult> {
  const supabase = await createClient();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) return { success: false, error: "Not authenticated" };

  try {
    await prisma.workerProfile.update({
      where: { userId: user.id },
      data: {
        availabilitySchedule: {
          days: schedule.days,
          startTime: schedule.startTime,
          endTime: schedule.endTime,
          note: schedule.note || "",
        },
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/workers");
    revalidatePath(`/workers/${user.id}`);
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update availability schedule.";
    return { success: false, error: msg };
  }
}

/* ── Toggle Worker Urgent Gig Alerts Opt-In ────────────────────── */
export async function toggleUrgentAlertsPreference(): Promise<
  ProfileActionResult & { urgentAlertsEnabled?: boolean }
> {
  const supabase = await createClient();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) return { success: false, error: "Not authenticated" };

  try {
    const profile = await prisma.workerProfile.findUnique({
      where: { userId: user.id },
      select: { urgentAlertsEnabled: true },
    });
    if (!profile) return { success: false, error: "Worker profile not found." };

    const updated = await prisma.workerProfile.update({
      where: { userId: user.id },
      data: { urgentAlertsEnabled: !profile.urgentAlertsEnabled },
      select: { urgentAlertsEnabled: true },
    });

    revalidatePath("/dashboard");
    return { success: true, urgentAlertsEnabled: updated.urgentAlertsEnabled };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update urgent alert preference.";
    return { success: false, error: msg };
  }
}

/* ── Request Background Check (Worker Trust & Safety) ──────────── */
export async function requestBackgroundCheck(): Promise<ProfileActionResult> {
  const supabase = await createClient();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) return { success: false, error: "Not authenticated" };

  try {
    const profile = await prisma.workerProfile.findUnique({
      where: { userId: user.id },
      select: { kycStatus: true, backgroundCheckStatus: true },
    });
    if (!profile) return { success: false, error: "Worker profile not found." };
    if (profile.backgroundCheckStatus === "VERIFIED") {
      return { success: true };
    }

    await prisma.workerProfile.update({
      where: { userId: user.id },
      data: {
        backgroundCheckStatus: "PENDING",
        backgroundCheckNote: "Submitted for police/reference verification.",
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/workers");
    revalidatePath(`/workers/${user.id}`);
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to request background check.";
    return { success: false, error: msg };
  }
}

/* ── Submit KYC Verification (Citizenship / National ID / PAN) ── */
export async function submitKycVerification(data: {
  documentType: "CITIZENSHIP" | "NATIONAL_ID" | "PAN_OR_LICENSE";
  documentNumber: string;
  documentUrl?: string | null;
}): Promise<ProfileActionResult> {
  const supabase = await createClient();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) return { success: false, error: "Not authenticated" };

  if (!data.documentNumber || !data.documentNumber.trim()) {
    return { success: false, error: "Document number is required." };
  }
  if (!isSafeImageRef(data.documentUrl)) {
    return { success: false, error: "Invalid KYC document URL." };
  }

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { role: true },
    });

    if (!dbUser) return { success: false, error: "User not found." };

    // Submit for Admin Verification review (sets status: PENDING for operator review)
    if (dbUser.role === "WORKER") {
      const existingProfile = await prisma.workerProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
      if (!existingProfile) {
        return { success: false, error: "Please complete your worker profile before submitting KYC." };
      }
      await prisma.workerProfile.update({
        where: { userId: user.id },
        data: {
          kycStatus: "PENDING",
          kycDocumentType: data.documentType,
          kycDocumentNumber: data.documentNumber.trim(),
          kycDocumentUrl: data.documentUrl || null,
          kycVerifiedAt: null,
        },
      });
    } else if (dbUser.role === "RECRUITER") {
      const existingProfile = await prisma.recruiterProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
      if (!existingProfile) {
        return { success: false, error: "Please complete your recruiter profile before submitting KYC." };
      }
      await prisma.recruiterProfile.update({
        where: { userId: user.id },
        data: {
          kycStatus: "PENDING",
          kycDocumentType: data.documentType,
          kycDocumentNumber: data.documentNumber.trim(),
          kycDocumentUrl: data.documentUrl || null,
          kycVerifiedAt: null,
        },
      });
    } else {
      return { success: false, error: "KYC verification is only applicable to worker and recruiter accounts." };
    }

    revalidatePath("/dashboard");
    revalidatePath("/workers");
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to submit KYC.";
    return { success: false, error: msg };
  }
}

/* ── Fetch Single Worker Profile by ID (for /workers/[id]) ────── */
export async function getWorkerById(workerId: string) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    // workerId can be either worker_profiles.id or user.id
    const worker = await prisma.user.findFirst({
      where: {
        role: "WORKER",
        OR: [
          { id: workerId },
          { workerProfile: { id: workerId } },
        ],
      },
      select: {
        id: true,
        email: true,
        phone: true,
        phoneVerified: true,
        createdAt: true,
        workerProfile: true,
        reviewsReceived: {
          orderBy: { createdAt: "desc" },
          include: {
            author: {
              select: {
                id: true,
                email: true,
                recruiterProfile: {
                  select: {
                    name: true,
                    businessName: true,
                    profilePhotoUrl: true,
                  },
                },
              },
            },
            job: {
              select: {
                id: true,
                title: true,
                category: true,
              },
            },
          },
        },
        applications: {
          where: {
            OR: [
              { status: ApplicationStatus.COMPLETED },
              { status: ApplicationStatus.ACCEPTED, job: { status: "COMPLETED" } },
            ],
          },
          include: {
            job: {
              select: {
                id: true,
                title: true,
                category: true,
                address: true,
                budget: true,
                createdAt: true,
              },
            },
          },
          orderBy: { updatedAt: "desc" },
        },
        _count: {
          select: {
            applications: true,
            reviewsReceived: true,
          },
        },
      },
    });

    if (!worker || !worker.workerProfile) return null;

    const isOwner = user?.id === worker.id;
    const activeFeatured =
      worker.workerProfile.isFeatured &&
      !!worker.workerProfile.featuredUntil &&
      new Date(worker.workerProfile.featuredUntil).getTime() > Date.now();

    const sanitizedWorker = {
      ...worker,
      email: isOwner ? worker.email : "",
      phone: user ? worker.phone : null,
      workerProfile: {
        ...worker.workerProfile,
        isFeatured: activeFeatured,
      },
      reviewsReceived: worker.reviewsReceived.map((rev) => ({
        ...rev,
        author: {
          ...rev.author,
          email: "",
        },
      })),
    };

    let recruiterOpenJobs: { id: string; title: string; category: string; budget: number | null }[] = [];
    let isRecruiter = false;

    if (user && user.id !== worker.id) {
      const caller = await prisma.user.findUnique({
        where: { id: user.id },
        select: {
          role: true,
          postedJobs: {
            where: { status: "OPEN" },
            select: { id: true, title: true, category: true, budget: true },
          },
        },
      });
      if (caller?.role === "RECRUITER") {
        isRecruiter = true;
        recruiterOpenJobs = caller.postedJobs;
      }
    }

    return {
      worker: sanitizedWorker,
      isOwner,
      isRecruiter,
      recruiterOpenJobs,
      currentUserId: user?.id || null,
    };
  } catch (err) {
    console.error("Error fetching worker by ID:", err);
    return null;
  }
}
