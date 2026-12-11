import { NextResponse } from "next/server";
import {
  fetchConversationMessagesForUser,
  getFastAuthUserId,
  sendChatMessageForUser,
} from "@/lib/chat-server";

export async function GET(request: Request) {
  try {
    const userId = await getFastAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get("conversationId");
    if (!conversationId) {
      return NextResponse.json(
        { error: "conversationId is required" },
        { status: 400 }
      );
    }

    const afterTimestamp = searchParams.get("after");
    const includeMeta = searchParams.get("includeMeta") === "1";

    const result = await fetchConversationMessagesForUser(
      userId,
      conversationId,
      { afterTimestamp, includeMeta }
    );

    if (!result) {
      return NextResponse.json({
        messages: [],
        currentUserId: userId,
      });
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("GET /api/chat/messages error:", err);
    return NextResponse.json(
      { error: "Failed to fetch messages" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const userId = await getFastAuthUserId();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Not authenticated" },
        { status: 401 }
      );
    }

    const body = (await request.json()) as {
      conversationId?: string;
      content?: string;
      audioUrl?: string | null;
    };

    if (!body?.conversationId) {
      return NextResponse.json(
        { success: false, error: "conversationId is required" },
        { status: 400 }
      );
    }

    const result = await sendChatMessageForUser(userId, {
      conversationId: body.conversationId,
      content: body.content ?? "",
      audioUrl: body.audioUrl ?? null,
    });

    return NextResponse.json(result, { status: result.success ? 200 : 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to send message.";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
