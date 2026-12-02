import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/app/admin/actions/auth";
import {
  createTeamMember,
  deleteTeamMember,
  listTeamMembers,
  updateTeamMember,
  type TeamMemberRow,
} from "@/lib/store";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { members, tableAvailable } = await listTeamMembers();
    return NextResponse.json({
      members,
      tableAvailable,
      currentAdmin: {
        email: session.email,
        name: session.name,
        role: session.role,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load team members.";
    console.error("GET /api/admin/users error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      phone?: string;
      role?: string;
    };

    const name = body.name?.trim();
    const email = body.email?.trim().toLowerCase();
    const phone = body.phone?.trim() || "";
    const role = body.role?.trim() || "Operations Manager";

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Valid name and email are required." }, { status: 400 });
    }

    const member = await createTeamMember({ name, email, phone, role });
    return NextResponse.json({ success: true, member });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create team member.";
    console.error("POST /api/admin/users error:", err);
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
      id?: string;
      role?: string;
      status?: TeamMemberRow["status"];
    };
    if (!body.id) {
      return NextResponse.json({ error: "Missing member id." }, { status: 400 });
    }

    await updateTeamMember(body.id, { role: body.role, status: body.status });
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update team member.";
    console.error("PATCH /api/admin/users error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const id = request.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing member id." }, { status: 400 });
    }

    await deleteTeamMember(id);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete team member.";
    console.error("DELETE /api/admin/users error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
