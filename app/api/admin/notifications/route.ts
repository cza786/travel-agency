import { NextResponse } from "next/server";
import { getAdminSession } from "@/app/admin/actions/auth";
import { getNotificationsData } from "@/lib/store";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await getNotificationsData();
    return NextResponse.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database error";
    console.error("GET /api/admin/notifications error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
