import { NextResponse } from "next/server";
import { getFastAuthUserId, openConversationForUser } from "@/lib/chat-server";

export async function POST(request: Request) {
  try {
    const userId = await getFastAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = (await request.json()) as {
      targetUserId?: string;
      jobId?: string | null;
    };

    if (!body?.targetUserId) {
      return NextResponse.json(
        { error: "targetUserId is required" },
        { status: 400 }
      );
    }

    const result = await openConversationForUser(
      userId,
      body.targetUserId,
      body.jobId
    );
    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to initiate conversation";
    const status = message === "Cannot chat with yourself" || message === "Invalid job reference for conversation"
      ? 400
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
