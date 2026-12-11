"use server";

import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export type MessageItem = {
  id: string;
  conversationId: string;
  senderId: string;
  receiverId: string;
  content: string;
  audioUrl?: string | null;
  isRead: boolean;
  createdAt: Date;
};

export type ConversationItem = {
  id: string;
  user1Id: string;
  user2Id: string;
  jobId?: string | null;
  updatedAt: Date;
  otherUser: {
    id: string;
    email: string;
    name: string;
    role: string;
    profilePhotoUrl?: string | null;
    kycStatus?: string | null;
  };
  job?: {
    id: string;
    title: string;
  } | null;
  lastMessage?: MessageItem | null;
  unreadCount: number;
};

export type OpenConversationResult = {
  conversationId: string;
  messages: MessageItem[];
  currentUserId: string;
};

/* ── Get or create a conversation between current user and target user ── */
export async function getOrCreateConversation(
  targetUserId: string,
  jobId?: string | null
): Promise<OpenConversationResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  if (user.id === targetUserId) throw new Error("Cannot chat with yourself");

  // Consistent ordering of user IDs to respect unique constraint
  const [user1Id, user2Id] = [user.id, targetUserId].sort();
  const normalizedJobId = jobId || null;

  if (normalizedJobId) {
    const job = await prisma.job.findUnique({
      where: { id: normalizedJobId },
      select: {
        recruiterId: true,
        applications: {
          where: { workerId: { in: [user.id, targetUserId] } },
          select: { id: true },
        },
      },
    });
    const isPartyToJob =
      job &&
      (job.recruiterId === user.id ||
        job.recruiterId === targetUserId ||
        job.applications.length > 0);
    if (!isPartyToJob) {
      throw new Error("Invalid job reference for conversation");
    }
  }

  // 1. Fast find existing conversation and its latest 100 messages
  let conversation = await prisma.conversation.findFirst({
    where: {
      user1Id,
      user2Id,
      jobId: normalizedJobId,
    },
    orderBy: { updatedAt: "desc" },
    include: {
      messages: {
        orderBy: { createdAt: "desc" },
        take: 100,
      },
    },
  });

  // 2. If no conversation exists yet, create it atomically (guarding nullable jobId races)
  if (!conversation) {
    try {
      conversation = await prisma.$transaction(async (db) => {
        if (!normalizedJobId) {
          // Serialize null-jobId creation per user pair using Postgres advisory transaction lock
          await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${user1Id}:${user2Id}`}))`;
          const rechecked = await db.conversation.findFirst({
            where: { user1Id, user2Id, jobId: null },
            orderBy: { updatedAt: "desc" },
            include: {
              messages: {
                orderBy: { createdAt: "desc" },
                take: 100,
              },
            },
          });
          if (rechecked) return rechecked;
        }
        return db.conversation.create({
          data: {
            user1Id,
            user2Id,
            jobId: normalizedJobId,
          },
          include: {
            messages: true,
          },
        });
      });
    } catch {
      // In case of race condition creating simultaneously
      conversation = await prisma.conversation.findFirst({
        where: {
          user1Id,
          user2Id,
          jobId: normalizedJobId,
        },
        orderBy: { updatedAt: "desc" },
        include: {
          messages: {
            orderBy: { createdAt: "desc" },
            take: 100,
          },
        },
      });
      if (!conversation) {
        throw new Error("Failed to initiate conversation");
      }
    }
  }

  const orderedMessages = [...conversation.messages].reverse();

  // 3. Mark unread messages received by current user (awaited for serverless reliability)
  const hasUnread = orderedMessages.some(
    (m) => !m.isRead && m.receiverId === user.id
  );
  if (hasUnread) {
    await prisma.message
      .updateMany({
        where: {
          conversationId: conversation.id,
          receiverId: user.id,
          isRead: false,
        },
        data: { isRead: true },
      })
      .catch(() => {});
  }

  return {
    conversationId: conversation.id,
    messages: orderedMessages,
    currentUserId: user.id,
  };
}

/* ── Fetch messages for a specific conversation ───────────────── */
export async function getConversationMessages(
  conversationId: string,
  afterTimestamp?: string
): Promise<MessageItem[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const parsedAfterDate = afterTimestamp ? new Date(afterTimestamp) : null;
  const validAfterDate =
    parsedAfterDate && !Number.isNaN(parsedAfterDate.getTime())
      ? parsedAfterDate
      : null;

  // Single query: access check + fetch messages
  const convo = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: {
      user1Id: true,
      user2Id: true,
      messages: {
        where: validAfterDate
          ? { createdAt: { gt: validAfterDate } }
          : undefined,
        orderBy: { createdAt: validAfterDate ? "asc" : "desc" },
        take: 100,
      },
    },
  });

  if (!convo || (convo.user1Id !== user.id && convo.user2Id !== user.id)) {
    return [];
  }

  const orderedMessages = validAfterDate ? convo.messages : [...convo.messages].reverse();

  // Mark unread messages (awaited for serverless reliability)
  const hasUnread = orderedMessages.some(
    (m) => !m.isRead && m.receiverId === user.id
  );
  if (hasUnread) {
    await prisma.message
      .updateMany({
        where: {
          conversationId,
          receiverId: user.id,
          isRead: false,
        },
        data: { isRead: true },
      })
      .catch(() => {});
  }

  return orderedMessages;
}

/* ── Mark received messages in a conversation as read ──────────── */
export async function markConversationMessagesRead(conversationId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false };

  try {
    await prisma.message.updateMany({
      where: {
        conversationId,
        receiverId: user.id,
        isRead: false,
      },
      data: { isRead: true },
    });
    return { success: true };
  } catch {
    return { success: false };
  }
}

/* ── Send a message (text and/or audio voice note) ─────────────── */
export async function sendMessage(data: {
  conversationId: string;
  content: string;
  audioUrl?: string | null;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Not authenticated" };

  const contentText = data.content.trim();
  if (!contentText && !data.audioUrl) {
    return { success: false, error: "Message cannot be empty." };
  }
  if (contentText.length > 5000) {
    return { success: false, error: "Message is too long (max 5000 characters)." };
  }
  if (data.audioUrl && data.audioUrl.length > 5_000_000) {
    return { success: false, error: "Voice note exceeds maximum allowed size." };
  }

  try {
    const convo = await prisma.conversation.findUnique({
      where: { id: data.conversationId },
      select: { user1Id: true, user2Id: true },
    });
    if (!convo || (convo.user1Id !== user.id && convo.user2Id !== user.id)) {
      return { success: false, error: "Conversation not found." };
    }

    const receiverId = convo.user1Id === user.id ? convo.user2Id : convo.user1Id;

    // Single transaction for creating message and updating conversation updatedAt
    const [message] = await prisma.$transaction([
      prisma.message.create({
        data: {
          conversationId: data.conversationId,
          senderId: user.id,
          receiverId,
          content: contentText || (data.audioUrl ? "🎙️ Voice message" : ""),
          audioUrl: data.audioUrl || null,
        },
      }),
      prisma.conversation.update({
        where: { id: data.conversationId },
        data: { updatedAt: new Date() },
      }),
    ]);

    // Create notification for receiver (awaited so serverless runtimes persist it)
    await prisma.notification
      .create({
        data: {
          userId: receiverId,
          type: "MESSAGE",
          title: "New chat message",
          titleNe: "नयाँ च्याट सन्देश",
          message: contentText || "🎙️ Voice message",
          messageNe: contentText || "🎙️ भ्वाइस नोट",
          link: `/dashboard?chat=${data.conversationId}`,
          isRead: false,
        },
      })
      .catch(() => {});

    return { success: true, message };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to send message.";
    return { success: false, error: msg };
  }
}

/* ── Fetch User's Conversations ───────────────────────────────── */
export async function getUserConversations(): Promise<ConversationItem[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const [convos, unreadGroups] = await Promise.all([
    prisma.conversation.findMany({
      where: {
        OR: [{ user1Id: user.id }, { user2Id: user.id }],
      },
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: {
        user1: {
          select: {
            id: true,
            email: true,
            role: true,
            workerProfile: { select: { name: true, profilePhotoUrl: true, kycStatus: true } },
            recruiterProfile: { select: { name: true, profilePhotoUrl: true, kycStatus: true } },
          },
        },
        user2: {
          select: {
            id: true,
            email: true,
            role: true,
            workerProfile: { select: { name: true, profilePhotoUrl: true, kycStatus: true } },
            recruiterProfile: { select: { name: true, profilePhotoUrl: true, kycStatus: true } },
          },
        },
        job: {
          select: { id: true, title: true },
        },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    }),
    prisma.message.groupBy({
      by: ["conversationId"],
      where: { receiverId: user.id, isRead: false },
      _count: { id: true },
    }),
  ]);

  const unreadByConvo = new Map<string, number>();
  for (const g of unreadGroups) {
    unreadByConvo.set(g.conversationId, g._count.id);
  }

  return convos.map((c) => {
    const otherUserRaw = c.user1Id === user.id ? c.user2 : c.user1;
    const profile = otherUserRaw.workerProfile || otherUserRaw.recruiterProfile;
    const name = profile?.name || otherUserRaw.email.split("@")[0];

    return {
      id: c.id,
      user1Id: c.user1Id,
      user2Id: c.user2Id,
      jobId: c.jobId,
      updatedAt: c.updatedAt,
      otherUser: {
        id: otherUserRaw.id,
        email: otherUserRaw.email,
        name,
        role: otherUserRaw.role,
        profilePhotoUrl: profile?.profilePhotoUrl ?? null,
        kycStatus: profile?.kycStatus ?? null,
      },
      job: c.job,
      lastMessage: c.messages[0] ?? null,
      unreadCount: unreadByConvo.get(c.id) ?? 0,
    };
  });
}
