"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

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

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { id: true, email: true },
      });
      if (dbUser) {
        userId = dbUser.id;
        resolvedEmail = dbUser.email;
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

    return { success: true };
  } catch (err) {
    console.error("Failed to submit feedback:", err);
    return {
      success: false,
      error: "Unable to submit feedback right now. Please try again.",
    };
  }
}
