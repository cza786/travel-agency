import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getAdminSession } from "@/app/admin/actions/auth";

const ALLOWED_STATUSES: Record<"booking" | "rental" | "message", readonly string[]> = {
  booking: ["pending", "confirmed", "completed", "cancelled"],
  rental: ["pending", "confirmed", "completed", "cancelled"],
  message: ["unread", "read", "replied"],
};

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [bookingsRes, rentalsRes, messagesRes] = await Promise.all([
      query(`SELECT * FROM public.bookings ORDER BY created_at DESC`),
      query(`SELECT * FROM public.rentals ORDER BY created_at DESC`),
      query(`SELECT * FROM public.contact_messages ORDER BY created_at DESC`),
    ]);

    return NextResponse.json({
      bookings: bookingsRes.rows,
      rentals: rentalsRes.rows,
      messages: messagesRes.rows,
    });
  } catch (err) {
    console.error("PostgreSQL GET /api/admin/bookings error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      type?: "booking" | "rental" | "message";
      id?: string;
      status?: string;
    };

    const { type, id, status } = body;
    if (!type || !id || !status || !(type in ALLOWED_STATUSES)) {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    if (!ALLOWED_STATUSES[type].includes(status)) {
      return NextResponse.json({ error: "Invalid status value." }, { status: 400 });
    }

    if (type === "booking") {
      await query(`UPDATE public.bookings SET status = $1 WHERE id = $2`, [status, id]);
    } else if (type === "rental") {
      await query(`UPDATE public.rentals SET status = $1 WHERE id = $2`, [status, id]);
    } else {
      await query(`UPDATE public.contact_messages SET status = $1 WHERE id = $2`, [status, id]);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("PostgreSQL PATCH /api/admin/bookings error:", err);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}
