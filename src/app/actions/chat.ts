"use server";

import { prisma } from "@/lib/prisma";
import {
  fetchConversationMessagesForUser,
  getFastAuthUserId,
  openConversationForUser,
  sanitizeMessageForTransfer,
  sendChatMessageForUser,
  type ChatMessageDTO,
} from "@/lib/chat-server";

export type MessageItem = ChatMessageDTO;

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
  const userId = await getFastAuthUserId();
  if (!userId) throw new Error("Not authenticated");
  return openConversationForUser(userId, targetUserId, jobId);
}

/* ── Fetch messages for a specific conversation ───────────────── */
export async function getConversationMessages(
  conversationId: string,
  afterTimestamp?: string
): Promise<MessageItem[]> {
  const userId = await getFastAuthUserId();
  if (!userId) return [];

  const result = await fetchConversationMessagesForUser(
    userId,
    conversationId,
    { afterTimestamp }
  );
  return result?.messages ?? [];
}

/* ── Mark received messages in a conversation as read ──────────── */
export async function markConversationMessagesRead(conversationId: string) {
  const userId = await getFastAuthUserId();
  if (!userId) return { success: false };

  try {
    await prisma.message.updateMany({
      where: {
        conversationId,
        receiverId: userId,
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
  const userId = await getFastAuthUserId();
  if (!userId) return { success: false, error: "Not authenticated" };

  try {
    return await sendChatMessageForUser(userId, data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to send message.";
    return { success: false, error: msg };
  }
}

/* ── Fetch User's Conversations ───────────────────────────────── */
export async function getUserConversations(): Promise<ConversationItem[]> {
  const userId = await getFastAuthUserId();
  if (!userId) return [];

  const [convos, unreadGroups] = await Promise.all([
    prisma.conversation.findMany({
      where: {
        OR: [{ user1Id: userId }, { user2Id: userId }],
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
      where: { receiverId: userId, isRead: false },
      _count: { id: true },
    }),
  ]);

  const unreadByConvo = new Map<string, number>();
  for (const g of unreadGroups) {
    unreadByConvo.set(g.conversationId, g._count.id);
  }

  return convos.map((c) => {
    const otherUserRaw = c.user1Id === userId ? c.user2 : c.user1;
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
      lastMessage: c.messages[0] ? sanitizeMessageForTransfer(c.messages[0]) : null,
      unreadCount: unreadByConvo.get(c.id) ?? 0,
    };
  });
}
