import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getAdminSession } from "@/app/admin/actions/auth";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [bRes, rRes, mRes] = await Promise.all([
      query(`SELECT id, full_name, pickup, created_at FROM public.bookings ORDER BY created_at DESC LIMIT 2`),
      query(`SELECT id, name, pickup, created_at FROM public.rentals ORDER BY created_at DESC LIMIT 2`),
      query(`SELECT id, name, message, created_at FROM public.contact_messages ORDER BY created_at DESC LIMIT 2`),
    ]);

    return NextResponse.json({
      bookings: bRes.rows,
      rentals: rRes.rows,
      messages: mRes.rows,
    });
  } catch (err) {
    console.error("PostgreSQL GET /api/admin/notifications error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}
