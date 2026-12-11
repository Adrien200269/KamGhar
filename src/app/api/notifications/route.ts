import { NextResponse } from "next/server";
import { getFastAuthUserId } from "@/lib/auth-server";
import { fetchUserNotificationsForUser } from "@/lib/notifications-server";

export async function GET() {
  const userId = await getFastAuthUserId();
  if (!userId) {
    return NextResponse.json({ notifications: [], unreadCount: 0 });
  }

  const data = await fetchUserNotificationsForUser(userId);
  return NextResponse.json(data);
}
