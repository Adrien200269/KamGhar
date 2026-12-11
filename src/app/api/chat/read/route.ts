import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getFastAuthUserId } from "@/lib/chat-server";

export async function POST(request: Request) {
  try {
    const userId = await getFastAuthUserId();
    if (!userId) {
      return NextResponse.json({ success: false }, { status: 401 });
    }

    const body = (await request.json()) as { conversationId?: string };
    if (!body?.conversationId) {
      return NextResponse.json({ success: false }, { status: 400 });
    }

    await prisma.message.updateMany({
      where: {
        conversationId: body.conversationId,
        receiverId: userId,
        isRead: false,
      },
      data: { isRead: true },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
