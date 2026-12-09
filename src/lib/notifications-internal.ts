import { prisma } from "@/lib/prisma";
import type { NotificationType } from "@/app/actions/notification";

/**
 * Internal server-only helper to persist an in-app notification.
 * Intentionally NOT exported from a `"use server"` file so it cannot be
 * invoked as an unauthenticated client Server Action.
 */
export async function createNotification(data: {
  userId: string;
  type: NotificationType;
  title: string;
  titleNe?: string;
  message: string;
  messageNe?: string;
  link?: string;
}) {
  try {
    const notif = await prisma.notification.create({
      data: {
        userId: data.userId,
        type: data.type,
        title: data.title,
        titleNe: data.titleNe || data.title,
        message: data.message,
        messageNe: data.messageNe || data.message,
        link: data.link || null,
        isRead: false,
      },
    });

    return { success: true, notification: notif };
  } catch (err) {
    console.error("Error creating notification:", err);
    return { success: false, error: "Failed to create notification" };
  }
}
