import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/app/admin/actions/auth";
import { deletePrice, listPrices, upsertPrice } from "@/lib/store";
import type { PricingEntry } from "@/lib/pricing";

export async function GET() {
  try {
    const prices = await listPrices();
    return NextResponse.json({ prices });
  } catch (err) {
    console.warn("GET /api/prices fallback:", err);
    return NextResponse.json({ prices: null, fallback: true });
  }
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<PricingEntry>;
    if (!body.id || !body.service || !body.price || !body.category) {
      return NextResponse.json({ error: "Missing required pricing fields." }, { status: 400 });
    }

    await upsertPrice({
      id: body.id,
      category: body.category,
      service: body.service,
      price: body.price,
      numericPrice: Number(body.numericPrice) || 0,
      unit: body.unit,
      status: body.status || "Active",
      iconType: body.iconType || "car",
      description: body.description,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save price.";
    console.error("POST /api/prices error:", err);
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
      return NextResponse.json({ error: "Missing price id." }, { status: 400 });
    }

    await deletePrice(id);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete price.";
    console.error("DELETE /api/prices error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
