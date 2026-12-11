"use server";

import { revalidatePath } from "next/cache";
import { getFastAuthUserId } from "@/lib/auth-server";
import {
  fetchUserNotificationsForUser,
  type NotificationItem,
  type NotificationType,
} from "@/lib/notifications-server";
import { prisma } from "@/lib/prisma";

export type { NotificationType, NotificationItem };

/* ── Fetch aggregated notifications for current user ─────────── */
export async function getUserNotifications(): Promise<{
  notifications: NotificationItem[];
  unreadCount: number;
}> {
  const userId = await getFastAuthUserId();
  if (!userId) {
    return { notifications: [], unreadCount: 0 };
  }
  return fetchUserNotificationsForUser(userId);
}

/* ── Mark a specific notification as read ────────────────────── */
export async function markNotificationAsRead(id: string, _type?: string) {
  try {
    const userId = await getFastAuthUserId();
    if (!userId) return { success: false, error: "Not authenticated" };
    const user = { id: userId };

    if (id.startsWith("msg-")) {
      const messageId = id.replace("msg-", "");
      const msg = await prisma.message
        .findUnique({
          where: { id: messageId },
          select: { conversationId: true },
        })
        .catch(() => null);

      await prisma.message.updateMany({
        where: { id: messageId, receiverId: user.id },
        data: { isRead: true },
      });

      // Also mark stored MESSAGE alerts for this user/chat as read
      if (msg?.conversationId) {
        await prisma.notification
          .updateMany({
            where: {
              userId: user.id,
              type: "MESSAGE",
              link: { contains: msg.conversationId },
              isRead: false,
            },
            data: { isRead: true },
          })
          .catch(() => {});
      }
    } else if (id.startsWith("app-") || id.startsWith("urgent-")) {
      // Persist user-scoped read status marker in database for dynamic notifications
      const notifType: NotificationType = id.startsWith("urgent-")
        ? "URGENT_BROADCAST"
        : id.startsWith("app-status-")
        ? "APPLICATION_STATUS"
        : "JOB_APPLICATION";

      const markerId = `marker:${user.id}:${id}`;
      await prisma.notification.upsert({
        where: { id: markerId },
        create: {
          id: markerId,
          userId: user.id,
          type: notifType,
          title: "Notification Read Marker",
          message: "Marked as read",
          isRead: true,
        },
        update: {
          isRead: true,
        },
      });
    } else {
      await prisma.notification.updateMany({
        where: { id, userId: user.id },
        data: { isRead: true },
      });
    }

    revalidatePath("/dashboard");
    return { success: true };
  } catch (err) {
    console.error("Error marking notification as read:", err);
    return { success: false, error: "Failed to mark as read" };
  }
}

/* ── Mark all notifications as read ─────────────────────────── */
export async function markAllNotificationsAsRead(ids?: string[]) {
  try {
    const userId = await getFastAuthUserId();
    if (!userId) return { success: false, error: "Not authenticated" };
    const user = { id: userId };

    // 1. Mark all received messages as read
    await prisma.message.updateMany({
      where: { receiverId: user.id, isRead: false },
      data: { isRead: true },
    });

    // 2. Mark all stored notifications as read
    try {
      await prisma.notification.updateMany({
        where: { userId: user.id, isRead: false },
        data: { isRead: true },
      });
    } catch {
      // Non-blocking
    }

    // 3. Collect virtual IDs to mark as read
    const virtualIds = new Set<string>();

    if (ids && Array.isArray(ids)) {
      for (const id of ids) {
        if (id.startsWith("app-") || id.startsWith("urgent-")) {
          virtualIds.add(id);
        }
      }
    }

    // Automatically discover any dynamic notifications for current user
    const [appsOnJobs, myApps, urgentGigs] = await Promise.all([
      prisma.application.findMany({
        where: { job: { recruiterId: user.id } },
        select: { id: true },
        take: 20,
      }).catch(() => []),
      prisma.application.findMany({
        where: { workerId: user.id, status: { not: "APPLIED" } },
        select: { id: true },
        take: 20,
      }).catch(() => []),
      prisma.job.findMany({
        where: {
          urgency: "URGENT",
          status: "OPEN",
          createdAt: { gte: new Date(Date.now() - 48 * 60 * 60 * 1000) },
        },
        select: { id: true },
        take: 10,
      }).catch(() => []),
    ]);

    for (const a of appsOnJobs) virtualIds.add(`app-${a.id}`);
    for (const a of myApps) virtualIds.add(`app-status-${a.id}`);
    for (const j of urgentGigs) virtualIds.add(`urgent-${j.id}`);

    // Persist user-scoped read markers for all virtual notification items
    if (virtualIds.size > 0) {
      await Promise.all(
        Array.from(virtualIds).map((vId) => {
          const notifType: NotificationType = vId.startsWith("urgent-")
            ? "URGENT_BROADCAST"
            : vId.startsWith("app-status-")
            ? "APPLICATION_STATUS"
            : "JOB_APPLICATION";

          const markerId = `marker:${user.id}:${vId}`;
          return prisma.notification.upsert({
            where: { id: markerId },
            create: {
              id: markerId,
              userId: user.id,
              type: notifType,
              title: "Read Marker",
              message: "Marked as read",
              isRead: true,
            },
            update: {
              isRead: true,
            },
          });
        })
      ).catch(() => {});
    }

    revalidatePath("/dashboard");
    return { success: true };
  } catch (err) {
    console.error("Error marking all notifications as read:", err);
    return { success: false, error: "Failed to mark all as read" };
  }
}
