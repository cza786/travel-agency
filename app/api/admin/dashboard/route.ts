import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/app/admin/actions/auth";
import { getDashboardData } from "@/lib/store";

export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rangeParam = request.nextUrl.searchParams.get("range");
  const rangeDays: 7 | 30 = rangeParam === "30d" ? 30 : 7;

  try {
    const dashboard = await getDashboardData(rangeDays);
    return NextResponse.json(dashboard);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database error";
    console.error("GET /api/admin/dashboard error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
