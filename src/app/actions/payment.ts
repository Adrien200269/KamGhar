"use server";

import { revalidatePath } from "next/cache";
import { getFastAuthUser, getFastAuthUserId } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import { PaymentGateway, PaymentStatus, TransactionType } from "@prisma/client";
import { BOOST_PACKAGES, FEATURE_PACKAGES } from "@/lib/constants";
import { getSiteUrl } from "@/lib/site-url";
import { initiateKhaltiPayment, verifyKhaltiPayment, isKhaltiConfigured } from "@/lib/khalti";
import {
  createEsewaPaymentPayload,
  verifyEsewaTransaction,
  isEsewaConfigured,
  getEsewaGatewayUrl,
} from "@/lib/esewa";

export type PaymentResult = {
  success: boolean;
  error?: string;
  transactionId?: string;
  amount?: number;
  gateway?: PaymentGateway;
  paymentUrl?: string;
  esewaConfig?: {
    actionUrl: string;
    fields: Record<string, string>;
  };
};

/* ── Initiate Job Boost Payment ────────────────────────────── */
export async function initiateBoostPayment(input: {
  jobId: string;
  days: number;
  gateway: "ESEWA" | "KHALTI";
}): Promise<PaymentResult> {
  const user = await getFastAuthUser();
  if (!user) {
    return { success: false, error: "Please log in to boost this job." };
  }

  const pkg = BOOST_PACKAGES.find((p) => p.days === input.days);
  if (!pkg) {
    return { success: false, error: "Invalid boost package selected." };
  }

  try {
    const job = await prisma.job.findUnique({
      where: { id: input.jobId },
      select: { id: true, recruiterId: true, title: true, status: true },
    });

    if (!job || job.recruiterId !== user.id) {
      return { success: false, error: "Job listing not found or unauthorized." };
    }

    if (job.status === "COMPLETED" || job.status === "CLOSED") {
      return { success: false, error: "Completed or closed jobs cannot be boosted." };
    }

    if (input.gateway === "KHALTI" && !isKhaltiConfigured()) {
      return { success: false, error: "Khalti payment gateway is not configured." };
    }
    if (input.gateway === "ESEWA" && !isEsewaConfigured()) {
      return { success: false, error: "eSewa payment gateway is not configured." };
    }

    const transaction = await prisma.transaction.create({
      data: {
        userId: user.id,
        jobId: job.id,
        type: TransactionType.BOOST_JOB,
        amount: pkg.price,
        gateway: input.gateway === "ESEWA" ? PaymentGateway.ESEWA : PaymentGateway.KHALTI,
        status: PaymentStatus.PENDING,
        metadata: {
          packageDays: pkg.days,
          jobTitle: job.title,
        },
      },
    });

    let paymentUrl: string | undefined;
    let esewaConfig: PaymentResult["esewaConfig"] | undefined;

    if (input.gateway === "KHALTI") {
      try {
        const siteUrl = await getSiteUrl();
        const khaltiRes = await initiateKhaltiPayment({
          returnUrl: `${siteUrl}/payment/callback`,
          websiteUrl: siteUrl,
          amount: Math.round(pkg.price * 100),
          purchaseOrderId: transaction.id,
          purchaseOrderName: `KamGhar Boost: ${job.title}`,
          customerInfo: {
            name:
              (typeof user.user_metadata?.full_name === "string" &&
                user.user_metadata.full_name) ||
              user.email ||
              "KamGhar User",
            email: user.email,
          },
        });

        if (khaltiRes.success && khaltiRes.data?.payment_url) {
          paymentUrl = khaltiRes.data.payment_url;
          await prisma.transaction.update({
            where: { id: transaction.id },
            data: {
              gatewayRef: khaltiRes.data.pidx,
              metadata: {
                ...((transaction.metadata as object) || {}),
                pidx: khaltiRes.data.pidx,
              },
            },
          });
        } else {
          await prisma.transaction.update({
            where: { id: transaction.id },
            data: { status: PaymentStatus.FAILED },
          }).catch(() => {});
          return { success: false, error: khaltiRes.error || "Failed to initiate Khalti checkout." };
        }
      } catch (khaltiErr) {
        await prisma.transaction.update({
          where: { id: transaction.id },
          data: { status: PaymentStatus.FAILED },
        }).catch(() => {});
        console.error("Khalti initiation exception:", khaltiErr);
        return { success: false, error: "Failed to connect to Khalti gateway." };
      }
    } else if (input.gateway === "ESEWA") {
      try {
        const siteUrl = await getSiteUrl();
        const payload = createEsewaPaymentPayload({
          amount: pkg.price,
          transactionUuid: transaction.id,
          successUrl: `${siteUrl}/payment/callback`,
          failureUrl: `${siteUrl}/payment/callback?gateway=esewa&status=failed&purchase_order_id=${transaction.id}`,
        });

        esewaConfig = {
          actionUrl: getEsewaGatewayUrl(),
          fields: payload as unknown as Record<string, string>,
        };
      } catch (esewaErr) {
        await prisma.transaction.update({
          where: { id: transaction.id },
          data: { status: PaymentStatus.FAILED },
        }).catch(() => {});
        console.error("eSewa boost payment initiation exception:", esewaErr);
        return { success: false, error: "Failed to prepare eSewa checkout." };
      }
    }

    if (input.gateway === "KHALTI" && !paymentUrl) {
      return { success: false, error: "Khalti gateway is not configured or failed to return a checkout URL." };
    }
    if (input.gateway === "ESEWA" && !esewaConfig) {
      return { success: false, error: "eSewa gateway is not configured." };
    }

    return {
      success: true,
      transactionId: transaction.id,
      amount: pkg.price,
      gateway: transaction.gateway,
      paymentUrl,
      esewaConfig,
    };
  } catch (err) {
    console.error("Initiate boost payment error:", err);
    return { success: false, error: "Failed to initiate payment." };
  }
}

/* ── Initiate Worker Feature Profile Payment ───────────────── */
export async function initiateFeaturePayment(input: {
  days: number;
  gateway: "ESEWA" | "KHALTI";
}): Promise<PaymentResult> {
  const user = await getFastAuthUser();
  if (!user) {
    return { success: false, error: "Please log in to feature your profile." };
  }

  const pkg = FEATURE_PACKAGES.find((p) => p.days === input.days);
  if (!pkg) {
    return { success: false, error: "Invalid featured package selected." };
  }

  try {
    const worker = await prisma.workerProfile.findUnique({
      where: { userId: user.id },
      select: { id: true, name: true },
    });

    if (!worker) {
      return { success: false, error: "Worker profile not found." };
    }

    if (input.gateway === "KHALTI" && !isKhaltiConfigured()) {
      return { success: false, error: "Khalti payment gateway is not configured." };
    }
    if (input.gateway === "ESEWA" && !isEsewaConfigured()) {
      return { success: false, error: "eSewa payment gateway is not configured." };
    }

    const transaction = await prisma.transaction.create({
      data: {
        userId: user.id,
        type: TransactionType.FEATURE_PROFILE,
        amount: pkg.price,
        gateway: input.gateway === "ESEWA" ? PaymentGateway.ESEWA : PaymentGateway.KHALTI,
        status: PaymentStatus.PENDING,
        metadata: {
          packageDays: pkg.days,
          workerName: worker.name,
        },
      },
    });

    let paymentUrl: string | undefined;
    let esewaConfig: PaymentResult["esewaConfig"] | undefined;

    if (input.gateway === "KHALTI") {
      try {
        const siteUrl = await getSiteUrl();
        const khaltiRes = await initiateKhaltiPayment({
          returnUrl: `${siteUrl}/payment/callback`,
          websiteUrl: siteUrl,
          amount: Math.round(pkg.price * 100),
          purchaseOrderId: transaction.id,
          purchaseOrderName: `KamGhar Featured: ${worker.name}`,
          customerInfo: {
            name:
              worker.name ||
              (typeof user.user_metadata?.full_name === "string" &&
                user.user_metadata.full_name) ||
              user.email ||
              "KamGhar Worker",
            email: user.email,
          },
        });

        if (khaltiRes.success && khaltiRes.data?.payment_url) {
          paymentUrl = khaltiRes.data.payment_url;
          await prisma.transaction.update({
            where: { id: transaction.id },
            data: {
              gatewayRef: khaltiRes.data.pidx,
              metadata: {
                ...((transaction.metadata as object) || {}),
                pidx: khaltiRes.data.pidx,
              },
            },
          });
        } else {
          await prisma.transaction.update({
            where: { id: transaction.id },
            data: { status: PaymentStatus.FAILED },
          }).catch(() => {});
          return { success: false, error: khaltiRes.error || "Failed to initiate Khalti checkout." };
        }
      } catch (khaltiErr) {
        await prisma.transaction.update({
          where: { id: transaction.id },
          data: { status: PaymentStatus.FAILED },
        }).catch(() => {});
        console.error("Khalti initiation exception:", khaltiErr);
        return { success: false, error: "Failed to connect to Khalti gateway." };
      }
    } else if (input.gateway === "ESEWA") {
      try {
        const siteUrl = await getSiteUrl();
        const payload = createEsewaPaymentPayload({
          amount: pkg.price,
          transactionUuid: transaction.id,
          successUrl: `${siteUrl}/payment/callback`,
          failureUrl: `${siteUrl}/payment/callback?gateway=esewa&status=failed&purchase_order_id=${transaction.id}`,
        });

        esewaConfig = {
          actionUrl: getEsewaGatewayUrl(),
          fields: payload as unknown as Record<string, string>,
        };
      } catch (esewaErr) {
        await prisma.transaction.update({
          where: { id: transaction.id },
          data: { status: PaymentStatus.FAILED },
        }).catch(() => {});
        console.error("eSewa feature payment initiation exception:", esewaErr);
        return { success: false, error: "Failed to prepare eSewa checkout." };
      }
    }

    if (input.gateway === "KHALTI" && !paymentUrl) {
      return { success: false, error: "Khalti gateway is not configured or failed to return a checkout URL." };
    }
    if (input.gateway === "ESEWA" && !esewaConfig) {
      return { success: false, error: "eSewa gateway is not configured." };
    }

    return {
      success: true,
      transactionId: transaction.id,
      amount: pkg.price,
      gateway: transaction.gateway,
      paymentUrl,
      esewaConfig,
    };
  } catch (err) {
    console.error("Initiate feature payment error:", err);
    return { success: false, error: "Failed to initiate payment." };
  }
}

/* ── Complete & Verify Payment (eSewa / Khalti) ───────────── */
export async function verifyAndCompletePayment(input: {
  transactionId: string;
  gatewayRef?: string;
  isSimulator?: boolean;
}): Promise<{
  success: boolean;
  error?: string;
  details?: {
    type: TransactionType;
    itemTitle?: string;
    days?: number;
    amount?: number;
    gatewayRef?: string;
  };
}> {
  const userId = await getFastAuthUserId();
  if (!userId) {
    return { success: false, error: "Authentication required." };
  }
  const user = { id: userId };

  try {
    const transaction = await prisma.transaction.findUnique({
      where: { id: input.transactionId },
      include: { job: true },
    });

    if (!transaction || transaction.userId !== user.id) {
      return { success: false, error: "Transaction not found." };
    }

    const meta = (transaction.metadata as { packageDays?: number; jobTitle?: string; pidx?: string }) || {};
    const days = meta.packageDays || 7;
    const itemTitle =
      transaction.type === TransactionType.BOOST_JOB
        ? transaction.job?.title || meta.jobTitle || "Job Boost"
        : "Worker Profile Spotlight";

    if (transaction.status === PaymentStatus.COMPLETED) {
      return {
        success: true,
        details: {
          type: transaction.type,
          itemTitle,
          days,
          amount: transaction.amount,
          gatewayRef: transaction.gatewayRef || undefined,
        },
      };
    }

    if (transaction.status === PaymentStatus.FAILED) {
      return { success: false, error: "This payment transaction was marked as failed or canceled." };
    }

    if (
      transaction.type === TransactionType.BOOST_JOB &&
      (!transaction.job || transaction.job.status === "COMPLETED" || transaction.job.status === "CLOSED")
    ) {
      return { success: false, error: "Job is no longer active and cannot be boosted." };
    }

    let verifiedRef: string | undefined;

    if (transaction.gateway === PaymentGateway.KHALTI) {
      if (!isKhaltiConfigured()) {
        return { success: false, error: "Khalti gateway is not configured." };
      }

      const storedPidx = meta.pidx;
      if (!storedPidx) {
        return { success: false, error: "Missing stored Khalti payment token." };
      }
      if (input.gatewayRef && input.gatewayRef !== storedPidx) {
        return { success: false, error: "Khalti payment token mismatch." };
      }

      const verifyRes = await verifyKhaltiPayment(storedPidx);
      if (!verifyRes.success || verifyRes.data?.status !== "Completed") {
        return {
          success: false,
          error: verifyRes.error || `Khalti payment status: ${verifyRes.data?.status || "Incomplete"}`,
        };
      }

      const expectedPaisa = Math.round(transaction.amount * 100);
      if (verifyRes.data.total_amount !== expectedPaisa) {
        return { success: false, error: "Khalti payment amount mismatch." };
      }

      verifiedRef = verifyRes.data.transaction_id || storedPidx;
    } else if (transaction.gateway === PaymentGateway.ESEWA) {
      if (!isEsewaConfigured()) {
        return { success: false, error: "eSewa gateway is not configured." };
      }

      const verifyRes = await verifyEsewaTransaction({
        totalAmount: transaction.amount,
        transactionUuid: transaction.id,
      });

      if (!verifyRes.success || verifyRes.data?.status !== "COMPLETE") {
        return {
          success: false,
          error: verifyRes.error || `eSewa payment status: ${verifyRes.data?.status || "Incomplete"}`,
        };
      }

      verifiedRef = verifyRes.data.ref_id || input.gatewayRef || `ESEWA-${transaction.id}`;
    } else {
      return { success: false, error: "Unsupported payment gateway." };
    }

    // Prevent reusing the same gatewayRef across multiple completed transactions
    const existingRedeemed = await prisma.transaction.findFirst({
      where: {
        id: { not: transaction.id },
        status: PaymentStatus.COMPLETED,
        gatewayRef: verifiedRef,
      },
      select: { id: true },
    });
    if (existingRedeemed) {
      return { success: false, error: "Payment reference has already been redeemed." };
    }

    const additionalMs = days * 24 * 60 * 60 * 1000;
    const ref = verifiedRef;

    if (transaction.type === TransactionType.BOOST_JOB && transaction.jobId) {
      const outcome = await prisma.$transaction(async (db) => {
        const claimed = await db.transaction.updateMany({
          where: {
            id: transaction.id,
            status: PaymentStatus.PENDING,
          },
          data: {
            status: PaymentStatus.COMPLETED,
            gatewayRef: ref,
          },
        });

        if (claimed.count === 0) {
          return { alreadyCompleted: true as const, job: null };
        }

        const currentJob = await db.job.findUnique({
          where: { id: transaction.jobId! },
          select: {
            id: true,
            boostedUntil: true,
            title: true,
            address: true,
            budget: true,
            latitude: true,
            longitude: true,
            urgency: true,
          },
        });

        if (!currentJob) {
          return { alreadyCompleted: false as const, job: null };
        }

        const currentExpiry = currentJob.boostedUntil ? new Date(currentJob.boostedUntil).getTime() : 0;
        const baseTime = currentExpiry > Date.now() ? currentExpiry : Date.now();
        const expiresAt = new Date(baseTime + additionalMs);

        await db.job.update({
          where: { id: transaction.jobId! },
          data: {
            isBoosted: true,
            boostedUntil: expiresAt,
            urgency: "URGENT",
          },
        });

        return { alreadyCompleted: false as const, job: currentJob };
      });

      if (outcome.alreadyCompleted) {
        return {
          success: true,
          details: {
            type: transaction.type,
            itemTitle,
            days,
            amount: transaction.amount,
            gatewayRef: ref,
          },
        };
      }

      if (outcome.job) {
        const { dispatchUrgentBroadcastForJob } = await import("@/app/actions/job");
        await dispatchUrgentBroadcastForJob(outcome.job).catch(() => 0);
      }

      // Notification
      await prisma.notification.create({
        data: {
          userId: user.id,
          type: "SYSTEM",
          title: "🚀 Job Boost Activated!",
          titleNe: "🚀 काम बुस्ट सक्रिय भयो!",
          message: `Your job "${transaction.job?.title || outcome.job?.title || "listing"}" is now boosted at the top for ${days} days!`,
          messageNe: `तपाईंको काम "${transaction.job?.title || outcome.job?.title || "काम"}" अब ${days} दिनको लागि शीर्ष स्थानमा बुस्ट गरिएको छ!`,
          link: "/jobs",
        },
      });
    } else if (transaction.type === TransactionType.FEATURE_PROFILE) {
      const outcome = await prisma.$transaction(async (db) => {
        const claimed = await db.transaction.updateMany({
          where: {
            id: transaction.id,
            status: PaymentStatus.PENDING,
          },
          data: {
            status: PaymentStatus.COMPLETED,
            gatewayRef: ref,
          },
        });

        if (claimed.count === 0) {
          return { alreadyCompleted: true as const };
        }

        const currentWorker = await db.workerProfile.findUnique({
          where: { userId: user.id },
          select: { featuredUntil: true },
        });
        const currentExpiry = currentWorker?.featuredUntil ? new Date(currentWorker.featuredUntil).getTime() : 0;
        const baseTime = currentExpiry > Date.now() ? currentExpiry : Date.now();
        const expiresAt = new Date(baseTime + additionalMs);

        await db.workerProfile.update({
          where: { userId: user.id },
          data: {
            isFeatured: true,
            featuredUntil: expiresAt,
          },
        });

        return { alreadyCompleted: false as const };
      });

      if (outcome.alreadyCompleted) {
        return {
          success: true,
          details: {
            type: transaction.type,
            itemTitle,
            days,
            amount: transaction.amount,
            gatewayRef: ref,
          },
        };
      }

      // Notification
      await prisma.notification.create({
        data: {
          userId: user.id,
          type: "SYSTEM",
          title: "⭐ Featured Profile Spotlight Active!",
          titleNe: "⭐ फिचर्ड प्रोफाइल सक्रिय भयो!",
          message: `Your worker profile is now featured at the top of the directory for ${days} days!`,
          messageNe: `तपाईंको प्रोफाइल अब ${days} दिनको लागि कामदार सूचीको शीर्ष स्थानमा रहनेछ!`,
          link: "/workers",
        },
      });
    }

    revalidatePath("/dashboard");
    revalidatePath("/jobs");
    revalidatePath("/workers");
    revalidatePath("/admin");

    return {
      success: true,
      details: {
        type: transaction.type,
        itemTitle,
        days,
        amount: transaction.amount,
        gatewayRef: ref,
      },
    };
  } catch (err) {
    console.error("Verify payment error:", err);
    return { success: false, error: "Failed to finalize payment." };
  }
}

/* ── Mark Canceled/Failed Pending Transaction as FAILED ────── */
export async function markPaymentFailed(transactionId: string): Promise<{ success: boolean }> {
  const userId = await getFastAuthUserId();
  if (!userId) return { success: false };
  const user = { id: userId };

  try {
    await prisma.transaction.updateMany({
      where: {
        id: transactionId,
        userId: user.id,
        status: PaymentStatus.PENDING,
      },
      data: { status: PaymentStatus.FAILED },
    });
    return { success: true };
  } catch {
    return { success: false };
  }
}
