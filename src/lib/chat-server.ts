import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { getFastAuthUserId } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";

export { getFastAuthUserId };

export type ChatMessageDTO = {
  id: string;
  conversationId: string;
  senderId: string;
  receiverId: string;
  content: string;
  audioUrl?: string | null;
  isRead: boolean;
  createdAt: Date | string;
};

export type ChatRecipientMeta = {
  name: string;
  role: string;
  profilePhotoUrl?: string | null;
  phone?: string | null;
  verified?: boolean;
};

export function sanitizeMessageForTransfer(msg: {
  id: string;
  conversationId: string;
  senderId: string;
  receiverId: string;
  content: string;
  audioUrl: string | null;
  isRead: boolean;
  createdAt: Date;
}): ChatMessageDTO {
  // Offload large inline base64 data URIs to a cacheable audio endpoint
  const audioUrl =
    msg.audioUrl && msg.audioUrl.startsWith("data:")
      ? `/api/chat/audio/${msg.id}`
      : msg.audioUrl;

  return {
    id: msg.id,
    conversationId: msg.conversationId,
    senderId: msg.senderId,
    receiverId: msg.receiverId,
    content: msg.content,
    audioUrl,
    isRead: msg.isRead,
    createdAt: msg.createdAt,
  };
}

function scheduleMarkMessagesRead(conversationId: string, receiverId: string) {
  after(async () => {
    try {
      await prisma.message.updateMany({
        where: {
          conversationId,
          receiverId,
          isRead: false,
        },
        data: { isRead: true },
      });
    } catch {
      // Non-fatal background update
    }
  });
}

export async function openConversationForUser(
  userId: string,
  targetUserId: string,
  jobId?: string | null
) {
  if (userId === targetUserId) {
    throw new Error("Cannot chat with yourself");
  }

  const [user1Id, user2Id] = [userId, targetUserId].sort();
  const normalizedJobId = jobId || null;

  const jobCheckPromise = normalizedJobId
    ? prisma.job.findUnique({
        where: { id: normalizedJobId },
        select: {
          recruiterId: true,
          applications: {
            where: { workerId: { in: [userId, targetUserId] } },
            select: { id: true },
          },
        },
      })
    : Promise.resolve(null);

  const existingConvoPromise = prisma.conversation.findFirst({
    where: {
      user1Id,
      user2Id,
      jobId: normalizedJobId,
    },
    orderBy: { updatedAt: "desc" },
    include: {
      messages: {
        orderBy: { createdAt: "desc" },
        take: 60,
      },
    },
  });

  const [job, existingConversation] = await Promise.all([
    jobCheckPromise,
    existingConvoPromise,
  ]);

  if (normalizedJobId) {
    const isPartyToJob =
      job &&
      (job.recruiterId === userId ||
        job.recruiterId === targetUserId ||
        job.applications.length > 0);
    if (!isPartyToJob) {
      throw new Error("Invalid job reference for conversation");
    }
  }

  let conversation = existingConversation;

  if (!conversation) {
    try {
      conversation = await prisma.$transaction(async (db) => {
        if (!normalizedJobId) {
          await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${user1Id}:${user2Id}`}))`;
          const rechecked = await db.conversation.findFirst({
            where: { user1Id, user2Id, jobId: null },
            orderBy: { updatedAt: "desc" },
            include: {
              messages: {
                orderBy: { createdAt: "desc" },
                take: 60,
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
            take: 60,
          },
        },
      });
      if (!conversation) {
        throw new Error("Failed to initiate conversation");
      }
    }
  }

  const orderedRaw = [...conversation.messages].reverse();
  const hasUnread = orderedRaw.some((m) => !m.isRead && m.receiverId === userId);
  if (hasUnread) {
    scheduleMarkMessagesRead(conversation.id, userId);
  }

  return {
    conversationId: conversation.id,
    messages: orderedRaw.map(sanitizeMessageForTransfer),
    currentUserId: userId,
  };
}

export async function fetchConversationMessagesForUser(
  userId: string,
  conversationId: string,
  options?: { afterTimestamp?: string | null; includeMeta?: boolean }
) {
  const parsedAfterDate = options?.afterTimestamp
    ? new Date(options.afterTimestamp)
    : null;
  const validAfterDate =
    parsedAfterDate && !Number.isNaN(parsedAfterDate.getTime())
      ? parsedAfterDate
      : null;

  const convo = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: {
      user1Id: true,
      user2Id: true,
      ...(options?.includeMeta
        ? {
            user1: {
              select: {
                id: true,
                email: true,
                phone: true,
                role: true,
                workerProfile: {
                  select: { name: true, profilePhotoUrl: true, kycStatus: true },
                },
                recruiterProfile: {
                  select: { name: true, profilePhotoUrl: true, kycStatus: true },
                },
              },
            },
            user2: {
              select: {
                id: true,
                email: true,
                phone: true,
                role: true,
                workerProfile: {
                  select: { name: true, profilePhotoUrl: true, kycStatus: true },
                },
                recruiterProfile: {
                  select: { name: true, profilePhotoUrl: true, kycStatus: true },
                },
              },
            },
          }
        : {}),
      messages: {
        where: validAfterDate ? { createdAt: { gt: validAfterDate } } : undefined,
        orderBy: { createdAt: validAfterDate ? "asc" : "desc" },
        take: validAfterDate ? 100 : 60,
      },
    },
  });

  if (!convo || (convo.user1Id !== userId && convo.user2Id !== userId)) {
    return null;
  }

  const orderedRaw = validAfterDate ? convo.messages : [...convo.messages].reverse();
  const hasUnread = orderedRaw.some((m) => !m.isRead && m.receiverId === userId);
  if (hasUnread) {
    scheduleMarkMessagesRead(conversationId, userId);
  }

  let recipient: ChatRecipientMeta | undefined;
  if (options?.includeMeta && "user1" in convo && "user2" in convo) {
    const otherRaw = (convo.user1Id === userId ? convo.user2 : convo.user1) as {
      email: string;
      phone: string | null;
      role: string;
      workerProfile?: {
        name: string;
        profilePhotoUrl: string | null;
        kycStatus: string | null;
      } | null;
      recruiterProfile?: {
        name: string;
        profilePhotoUrl: string | null;
        kycStatus: string | null;
      } | null;
    };
    const prof = otherRaw.workerProfile || otherRaw.recruiterProfile;
    recipient = {
      name: prof?.name || otherRaw.email.split("@")[0] || "User",
      role: otherRaw.role,
      profilePhotoUrl: prof?.profilePhotoUrl ?? null,
      phone: otherRaw.phone ?? null,
      verified: prof?.kycStatus === "VERIFIED",
    };
  }

  return {
    messages: orderedRaw.map(sanitizeMessageForTransfer),
    currentUserId: userId,
    recipient,
  };
}

export async function sendChatMessageForUser(
  userId: string,
  data: {
    conversationId: string;
    content: string;
    audioUrl?: string | null;
  }
) {
  const contentText = data.content.trim();
  if (!contentText && !data.audioUrl) {
    return { success: false as const, error: "Message cannot be empty." };
  }
  if (contentText.length > 5000) {
    return {
      success: false as const,
      error: "Message is too long (max 5000 characters).",
    };
  }
  if (data.audioUrl && data.audioUrl.length > 5_000_000) {
    return {
      success: false as const,
      error: "Voice note exceeds maximum allowed size.",
    };
  }

  const messageId = randomUUID();
  const normalizedContent = contentText || (data.audioUrl ? "🎙️ Voice message" : "");
  const normalizedAudioUrl = data.audioUrl || null;

  // Single DB round-trip: authorize participant, resolve receiverId, and insert message
  const inserted = await prisma.$queryRaw<
    Array<{
      id: string;
      conversationId: string;
      senderId: string;
      receiverId: string;
      content: string;
      audioUrl: string | null;
      isRead: boolean;
      createdAt: Date;
    }>
  >`
    INSERT INTO public.messages ("id", "conversationId", "senderId", "receiverId", "content", "audioUrl", "isRead", "createdAt")
    SELECT
      ${messageId},
      c.id,
      ${userId},
      CASE WHEN c."user1Id" = ${userId} THEN c."user2Id" ELSE c."user1Id" END,
      ${normalizedContent},
      ${normalizedAudioUrl},
      false,
      NOW()
    FROM public.conversations c
    WHERE c.id = ${data.conversationId}
      AND (c."user1Id" = ${userId} OR c."user2Id" = ${userId})
    RETURNING id, "conversationId", "senderId", "receiverId", content, "audioUrl", "isRead", "createdAt"
  `;

  const message = inserted[0];
  if (!message) {
    return { success: false as const, error: "Conversation not found." };
  }

  after(async () => {
    await Promise.all([
      prisma.conversation
        .update({
          where: { id: data.conversationId },
          data: { updatedAt: new Date() },
        })
        .catch(() => {}),
      prisma.notification
        .create({
          data: {
            userId: message.receiverId,
            type: "MESSAGE",
            title: "New chat message",
            titleNe: "नयाँ च्याट सन्देश",
            message: normalizedContent,
            messageNe: contentText || "🎙️ भ्वाइस नोट",
            link: `/dashboard?chat=${data.conversationId}`,
            isRead: false,
          },
        })
        .catch(() => {}),
    ]);
  });

  return {
    success: true as const,
    message: sanitizeMessageForTransfer(message),
  };
}
