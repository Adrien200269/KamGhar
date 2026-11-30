"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { sendFeedbackEmail } from "@/lib/email";

const SubmitFeedbackSchema = z.object({
  category: z.enum(["GENERAL", "BUG", "FEATURE", "UX"]).default("GENERAL"),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  message: z
    .string()
    .trim()
    .min(5, "Please enter at least 5 characters of feedback.")
    .max(2000, "Feedback cannot exceed 2000 characters."),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .or(z.literal(""))
    .optional(),
  pageUrl: z.string().trim().max(500).optional(),
});

export type SubmitFeedbackInput = z.input<typeof SubmitFeedbackSchema>;

export type FeedbackActionResult = {
  success: boolean;
  error?: string;
};

/**
 * Persists user or guest feedback about the KamGhar platform.
 */
export async function submitFeedback(
  input: SubmitFeedbackInput
): Promise<FeedbackActionResult> {
  const parsed = SubmitFeedbackSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid feedback submission.",
    };
  }

  const { category, rating, message, email, pageUrl } = parsed.data;

  try {
    let userId: string | null = null;
    let resolvedEmail: string | null = email ? email : null;
    let submitterName: string | null = null;

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: {
          id: true,
          email: true,
          workerProfile: { select: { name: true } },
          recruiterProfile: { select: { name: true } },
        },
      });
      if (dbUser) {
        userId = dbUser.id;
        resolvedEmail = dbUser.email;
        submitterName =
          dbUser.workerProfile?.name || dbUser.recruiterProfile?.name || null;
      } else if (!resolvedEmail && user.email) {
        resolvedEmail = user.email;
      }
    }

    await prisma.feedback.create({
      data: {
        userId,
        email: resolvedEmail,
        category,
        rating: rating ?? null,
        message,
        pageUrl: pageUrl || null,
      },
    });

    await sendFeedbackEmail({
      category,
      rating: rating ?? null,
      message,
      submitterEmail: resolvedEmail,
      submitterName,
      pageUrl: pageUrl || null,
    });

    return { success: true };
  } catch (err) {
    console.error("Failed to submit feedback:", err);
    return {
      success: false,
      error: "Unable to submit feedback right now. Please try again.",
    };
  }
}

export type AdminFeedbackItem = {
  id: string;
  userId: string | null;
  email: string | null;
  category: "GENERAL" | "BUG" | "FEATURE" | "UX";
  rating: number | null;
  message: string;
  pageUrl: string | null;
  createdAt: Date;
  user: {
    id: string;
    email: string;
    role: string;
    workerProfile: { name: string } | null;
    recruiterProfile: { name: string } | null;
  } | null;
};

/**
 * Fetches all user/guest feedbacks for the Admin Console.
 */
export async function getAdminFeedbacksList(): Promise<{
  success: boolean;
  data?: AdminFeedbackItem[];
  error?: string;
}> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { role: true },
    });

    if (!dbUser || dbUser.role !== "ADMIN") {
      return { success: false, error: "Forbidden" };
    }

    const feedbacks = await prisma.feedback.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            workerProfile: { select: { name: true } },
            recruiterProfile: { select: { name: true } },
          },
        },
      },
    });

    return { success: true, data: feedbacks };
  } catch (err) {
    console.error("Failed to fetch admin feedbacks:", err);
    return { success: false, error: "Failed to load feedbacks" };
  }
}
