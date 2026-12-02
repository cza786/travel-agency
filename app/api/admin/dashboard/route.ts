import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getAdminSession } from "@/app/admin/actions/auth";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [bRows, bCount, rRows, rCount, cCount] = await Promise.all([
      query(`SELECT * FROM public.bookings ORDER BY created_at DESC LIMIT 6`),
      query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM public.bookings`),
      query(`SELECT * FROM public.rentals ORDER BY created_at DESC LIMIT 6`),
      query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM public.rentals`),
      query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM public.contact_messages`),
    ]);

    return NextResponse.json({
      bookings: bRows.rows,
      bookingsCount: bCount.rows[0]?.count ?? 0,
      rentals: rRows.rows,
      rentalsCount: rCount.rows[0]?.count ?? 0,
      messagesCount: cCount.rows[0]?.count ?? 0,
    });
  } catch (err) {
    console.error("PostgreSQL GET /api/admin/dashboard error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}
