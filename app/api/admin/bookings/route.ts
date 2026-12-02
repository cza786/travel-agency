import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/app/admin/actions/auth";
import {
  deleteInquiry,
  getInquiryById,
  listAllInquiries,
  updateInquiryStatus,
} from "@/lib/store";
import {
  notifyCustomerStatusChange,
  type StatusNotificationResult,
} from "@/lib/statusNotifications";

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
    const data = await listAllInquiries();
    return NextResponse.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database error";
    console.error("GET /api/admin/bookings error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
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

    const existing = await getInquiryById(type, id);
    if (!existing) {
      return NextResponse.json({ error: "Record not found." }, { status: 404 });
    }

    await updateInquiryStatus(type, id, status);

    let notification: StatusNotificationResult = { triggered: false, status };
    if (existing.status !== status) {
      try {
        notification = await notifyCustomerStatusChange(type, existing, status);
      } catch (notifyErr) {
        console.error("Status notification error:", notifyErr);
      }
    }

    return NextResponse.json({ success: true, notification });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database error";
    console.error("PATCH /api/admin/bookings error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const type = request.nextUrl.searchParams.get("type") as
      | "booking"
      | "rental"
      | "message"
      | null;
    const id = request.nextUrl.searchParams.get("id");

    if (!type || !id || !(type in ALLOWED_STATUSES)) {
      return NextResponse.json({ error: "Invalid delete parameters." }, { status: 400 });
    }

    await deleteInquiry(type, id);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database error";
    console.error("DELETE /api/admin/bookings error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
