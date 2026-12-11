import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getFastAuthUserId } from "@/lib/chat-server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ messageId: string }> }
) {
  try {
    const userId = await getFastAuthUserId();
    if (!userId) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { messageId } = await context.params;
    const msg = await prisma.message.findUnique({
      where: { id: messageId },
      select: {
        senderId: true,
        receiverId: true,
        audioUrl: true,
      },
    });

    if (!msg || (msg.senderId !== userId && msg.receiverId !== userId)) {
      return new NextResponse("Not found", { status: 404 });
    }

    if (!msg.audioUrl) {
      return new NextResponse("No audio", { status: 404 });
    }

    if (!msg.audioUrl.startsWith("data:")) {
      return NextResponse.redirect(msg.audioUrl);
    }

    const commaIndex = msg.audioUrl.indexOf(",");
    if (commaIndex === -1) {
      return new NextResponse("Invalid audio data", { status: 400 });
    }

    const meta = msg.audioUrl.slice(5, commaIndex);
    const mimeType = meta.split(";")[0] || "audio/webm";
    const base64Data = msg.audioUrl.slice(commaIndex + 1);
    const buffer = Buffer.from(base64Data, "base64");

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "private, max-age=31536000, immutable",
      },
    });
  } catch {
    return new NextResponse("Failed to load audio", { status: 500 });
  }
}
