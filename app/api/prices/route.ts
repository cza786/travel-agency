import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getAdminSession } from "@/app/admin/actions/auth";
import type { PricingEntry } from "@/lib/pricing";

interface PriceRow {
  id: string;
  category: PricingEntry["category"];
  service: string;
  price: string;
  numeric_price: string | number;
  unit: string | null;
  status: "Active" | "Inactive";
  icon: PricingEntry["iconType"];
}

export async function GET() {
  try {
    const result = await query<PriceRow>(
      `SELECT id, category, service, price, numeric_price, unit, status, icon
       FROM public.prices
       ORDER BY id ASC`
    );

    const prices: PricingEntry[] = result.rows.map((d) => ({
      id: d.id,
      category: d.category || "service",
      service: d.service,
      price: d.price,
      numericPrice: Number(d.numeric_price) || 0,
      unit: d.unit || undefined,
      status: d.status || "Active",
      iconType: d.icon || "car",
    }));

    return NextResponse.json({ prices });
  } catch (err) {
    console.warn("PostgreSQL GET /api/prices fallback:", err);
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

    await query(
      `INSERT INTO public.prices (id, category, service, price, numeric_price, unit, status, icon, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())
       ON CONFLICT (id) DO UPDATE SET
         category = EXCLUDED.category,
         service = EXCLUDED.service,
         price = EXCLUDED.price,
         numeric_price = EXCLUDED.numeric_price,
         unit = EXCLUDED.unit,
         status = EXCLUDED.status,
         icon = EXCLUDED.icon,
         updated_at = now()`,
      [
        body.id,
        body.category,
        body.service,
        body.price,
        Number(body.numericPrice) || 0,
        body.unit || null,
        body.status || "Active",
        body.iconType || "car",
      ]
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("PostgreSQL POST /api/prices error:", err);
    return NextResponse.json({ error: "Failed to save price." }, { status: 500 });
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

    await query(`DELETE FROM public.prices WHERE id = $1`, [id]);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("PostgreSQL DELETE /api/prices error:", err);
    return NextResponse.json({ error: "Failed to delete price." }, { status: 500 });
  }
}
