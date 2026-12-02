import fs from "fs";
import os from "os";
import path from "path";
import { query } from "@/lib/db";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { DEFAULT_PRICES, type PricingEntry } from "@/lib/pricing";
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from "@/lib/settings";

export interface BookingRow {
  id: string;
  reference_id: string;
  full_name: string;
  email: string;
  phone: string;
  pickup: string;
  dropoff: string;
  date: string;
  time: string;
  flight_number: string | null;
  passengers: number;
  luggage: number;
  vehicle: string;
  notes: string | null;
  locale: string;
  status: "pending" | "confirmed" | "completed" | "cancelled";
  created_at: string;
}

export interface RentalRow {
  id: string;
  reference_id: string;
  name: string;
  email: string;
  phone: string;
  pickup: string;
  start_date: string;
  end_date: string;
  notes: string | null;
  locale: string;
  status: "pending" | "confirmed" | "completed" | "cancelled";
  created_at: string;
}

export interface ContactMessageRow {
  id: string;
  name: string;
  email: string;
  message: string;
  locale: string;
  status: "unread" | "read" | "replied";
  created_at: string;
}

export interface TeamMemberRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  status: "Active" | "Pending" | "Inactive";
  created_at: string;
  updated_at?: string;
}

export function hasPostgresConfig(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function hasSupabaseConfig(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY;
  return Boolean(url?.trim() && key?.trim());
}

function hasRealSupabaseServiceKey(): boolean {
  const serviceKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ""
  ).trim();
  const anonKey = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    ""
  ).trim();

  if (!serviceKey) return false;
  if (serviceKey.startsWith("sb_publishable_")) return false;
  if (anonKey && serviceKey === anonKey) return false;
  return true;
}

async function getSupabaseAdminOrSessionClient() {
  if (hasRealSupabaseServiceKey()) {
    return createAdminClient();
  }
  // When service role key is not configured, use the SSR client carrying the authenticated admin session cookie
  return await createSupabaseServerClient();
}

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === "PGRST205" ||
    err.code === "42P01" ||
    Boolean(err.message && /does not exist|schema cache/i.test(err.message))
  );
}

let pgSchemaReady: Promise<void> | null = null;

async function ensurePostgresSchema(): Promise<void> {
  if (!hasPostgresConfig()) return;
  if (pgSchemaReady) return pgSchemaReady;

  pgSchemaReady = (async () => {
    try {
      await query(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);
      await query(`
        CREATE TABLE IF NOT EXISTS public.bookings (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          reference_id TEXT UNIQUE NOT NULL,
          full_name TEXT NOT NULL,
          email TEXT NOT NULL,
          phone TEXT NOT NULL,
          pickup TEXT NOT NULL,
          dropoff TEXT NOT NULL,
          date TEXT NOT NULL,
          time TEXT NOT NULL,
          flight_number TEXT,
          passengers INTEGER DEFAULT 2,
          luggage INTEGER DEFAULT 2,
          vehicle TEXT DEFAULT 'Mercedes-Benz V-Klasse / Vito',
          notes TEXT,
          locale TEXT DEFAULT 'de',
          status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
          created_at TIMESTAMPTZ DEFAULT now()
        )
      `);
      await query(`
        CREATE TABLE IF NOT EXISTS public.rentals (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          reference_id TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          email TEXT NOT NULL,
          phone TEXT NOT NULL,
          pickup TEXT NOT NULL,
          start_date TEXT NOT NULL,
          end_date TEXT NOT NULL,
          notes TEXT,
          locale TEXT DEFAULT 'de',
          status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
          created_at TIMESTAMPTZ DEFAULT now()
        )
      `);
      await query(`
        CREATE TABLE IF NOT EXISTS public.contact_messages (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          name TEXT NOT NULL,
          email TEXT NOT NULL,
          message TEXT NOT NULL,
          locale TEXT DEFAULT 'de',
          status TEXT DEFAULT 'unread' CHECK (status IN ('unread', 'read', 'replied')),
          created_at TIMESTAMPTZ DEFAULT now()
        )
      `);
      await query(`
        CREATE TABLE IF NOT EXISTS public.prices (
          id TEXT PRIMARY KEY,
          category TEXT NOT NULL DEFAULT 'service',
          service TEXT NOT NULL,
          price TEXT NOT NULL,
          numeric_price NUMERIC NOT NULL DEFAULT 0,
          unit TEXT,
          status TEXT DEFAULT 'Active',
          icon TEXT DEFAULT 'car',
          description TEXT,
          updated_at TIMESTAMPTZ DEFAULT now()
        )
      `);
      await query(`ALTER TABLE public.prices ADD COLUMN IF NOT EXISTS description TEXT`);
      await query(`
        CREATE TABLE IF NOT EXISTS public.site_settings (
          id TEXT PRIMARY KEY DEFAULT 'default',
          company_name TEXT NOT NULL DEFAULT 'First Class Drive',
          support_email TEXT NOT NULL DEFAULT 'info@taxizell.at',
          phone_number TEXT NOT NULL DEFAULT '+43 660 2276300',
          whatsapp_number TEXT NOT NULL DEFAULT '436602276300',
          location TEXT NOT NULL DEFAULT 'Zell am See, Österreich',
          opening_hours TEXT NOT NULL DEFAULT '24/7',
          default_locale TEXT NOT NULL DEFAULT 'de',
          logo_url TEXT,
          whatsapp_notifications BOOLEAN NOT NULL DEFAULT true,
          email_notifications BOOLEAN NOT NULL DEFAULT true,
          updated_at TIMESTAMPTZ DEFAULT now()
        )
      `);
      await query(`INSERT INTO public.site_settings (id) VALUES ('default') ON CONFLICT (id) DO NOTHING`);
      await query(`
        CREATE TABLE IF NOT EXISTS public.admin_users (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          phone TEXT DEFAULT '',
          role TEXT NOT NULL DEFAULT 'Operations Manager',
          status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Pending', 'Inactive')),
          created_at TIMESTAMPTZ DEFAULT now(),
          updated_at TIMESTAMPTZ DEFAULT now()
        )
      `);

      const { rows } = await query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM public.prices`);
      if ((rows[0]?.count ?? 0) === 0) {
        for (const p of DEFAULT_PRICES) {
          await query(
            `INSERT INTO public.prices (id, category, service, price, numeric_price, unit, status, icon, description)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             ON CONFLICT (id) DO NOTHING`,
            [
              p.id,
              p.category,
              p.service,
              p.price,
              p.numericPrice,
              p.unit || null,
              p.status,
              p.iconType,
              p.description || null,
            ]
          );
        }
      }
    } catch (err) {
      pgSchemaReady = null;
      throw err;
    }
  })();

  return pgSchemaReady;
}

// ---------------------------------------------------------------------------
// Customer Writes (Bookings, Rentals, Contact Messages)
// ---------------------------------------------------------------------------

export async function insertBooking(input: {
  referenceId: string;
  fullName: string;
  email: string;
  phone: string;
  pickup: string;
  dropoff: string;
  date: string;
  time: string;
  flightNumber?: string;
  passengers: number;
  luggage: number;
  vehicle: string;
  notes?: string;
  locale: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (hasPostgresConfig()) {
    await ensurePostgresSchema();
    await query(
      `INSERT INTO public.bookings (
        reference_id, full_name, email, phone, pickup, dropoff,
        date, time, flight_number, passengers, luggage, vehicle, notes, locale, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'pending')`,
      [
        input.referenceId,
        input.fullName,
        input.email,
        input.phone,
        input.pickup,
        input.dropoff,
        input.date,
        input.time,
        input.flightNumber || null,
        input.passengers,
        input.luggage,
        input.vehicle,
        input.notes || null,
        input.locale,
      ]
    );
    return { ok: true };
  }

  if (hasSupabaseConfig()) {
    const sb = createAdminClient();
    const { error } = await sb.from("bookings").insert({
      reference_id: input.referenceId,
      full_name: input.fullName,
      email: input.email,
      phone: input.phone,
      pickup: input.pickup,
      dropoff: input.dropoff,
      date: input.date,
      time: input.time,
      flight_number: input.flightNumber || null,
      passengers: input.passengers,
      luggage: input.luggage,
      vehicle: input.vehicle,
      notes: input.notes || null,
      locale: input.locale,
      status: "pending",
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  return { ok: false, error: "No database backend configured." };
}

export async function insertRental(input: {
  referenceId: string;
  name: string;
  email: string;
  phone: string;
  pickup: string;
  startDate: string;
  endDate: string;
  notes?: string;
  locale: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (hasPostgresConfig()) {
    await ensurePostgresSchema();
    await query(
      `INSERT INTO public.rentals (
        reference_id, name, email, phone, pickup, start_date, end_date, notes, locale, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending')`,
      [
        input.referenceId,
        input.name,
        input.email,
        input.phone,
        input.pickup,
        input.startDate,
        input.endDate,
        input.notes || null,
        input.locale,
      ]
    );
    return { ok: true };
  }

  if (hasSupabaseConfig()) {
    const sb = createAdminClient();
    const { error } = await sb.from("rentals").insert({
      reference_id: input.referenceId,
      name: input.name,
      email: input.email,
      phone: input.phone,
      pickup: input.pickup,
      start_date: input.startDate,
      end_date: input.endDate,
      notes: input.notes || null,
      locale: input.locale,
      status: "pending",
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  return { ok: false, error: "No database backend configured." };
}

export async function insertContactMessage(input: {
  name: string;
  email: string;
  message: string;
  locale: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (hasPostgresConfig()) {
    await ensurePostgresSchema();
    await query(
      `INSERT INTO public.contact_messages (name, email, message, locale, status)
       VALUES ($1, $2, $3, $4, 'unread')`,
      [input.name, input.email, input.message, input.locale]
    );
    return { ok: true };
  }

  if (hasSupabaseConfig()) {
    const sb = createAdminClient();
    const { error } = await sb.from("contact_messages").insert({
      name: input.name,
      email: input.email,
      message: input.message,
      locale: input.locale,
      status: "unread",
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  return { ok: false, error: "No database backend configured." };
}

// ---------------------------------------------------------------------------
// Admin Bookings / Rentals / Messages Queries & Mutations
// ---------------------------------------------------------------------------

export async function listAllInquiries(): Promise<{
  bookings: BookingRow[];
  rentals: RentalRow[];
  messages: ContactMessageRow[];
}> {
  if (hasPostgresConfig()) {
    await ensurePostgresSchema();
    const [bRes, rRes, mRes] = await Promise.all([
      query<BookingRow>(`SELECT * FROM public.bookings ORDER BY created_at DESC`),
      query<RentalRow>(`SELECT * FROM public.rentals ORDER BY created_at DESC`),
      query<ContactMessageRow>(`SELECT * FROM public.contact_messages ORDER BY created_at DESC`),
    ]);
    return {
      bookings: bRes.rows,
      rentals: rRes.rows,
      messages: mRes.rows,
    };
  }

  if (hasSupabaseConfig()) {
    const sb = await getSupabaseAdminOrSessionClient();
    const [bRes, rRes, mRes] = await Promise.all([
      sb.from("bookings").select("*").order("created_at", { ascending: false }),
      sb.from("rentals").select("*").order("created_at", { ascending: false }),
      sb.from("contact_messages").select("*").order("created_at", { ascending: false }),
    ]);

    const firstError = bRes.error || rRes.error || mRes.error;
    if (firstError) {
      throw new Error(firstError.message);
    }

    return {
      bookings: (bRes.data as BookingRow[]) ?? [],
      rentals: (rRes.data as RentalRow[]) ?? [],
      messages: (mRes.data as ContactMessageRow[]) ?? [],
    };
  }

  throw new Error("No database backend configured (DATABASE_URL or Supabase credentials missing).");
}

export async function getInquiryById(
  type: "booking" | "rental" | "message",
  id: string
): Promise<BookingRow | RentalRow | ContactMessageRow | null> {
  const table =
    type === "booking" ? "bookings" : type === "rental" ? "rentals" : "contact_messages";

  if (hasPostgresConfig()) {
    await ensurePostgresSchema();
    const res = await query<BookingRow | RentalRow | ContactMessageRow>(
      `SELECT * FROM public.${table} WHERE id = $1 LIMIT 1`,
      [id]
    );
    return res.rows[0] ?? null;
  }

  if (hasSupabaseConfig()) {
    const sb = await getSupabaseAdminOrSessionClient();
    const { data, error } = await sb.from(table).select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return (data as BookingRow | RentalRow | ContactMessageRow | null) ?? null;
  }

  throw new Error("No database backend configured.");
}

export async function updateInquiryStatus(
  type: "booking" | "rental" | "message",
  id: string,
  status: string
): Promise<void> {
  const table =
    type === "booking" ? "bookings" : type === "rental" ? "rentals" : "contact_messages";

  if (hasPostgresConfig()) {
    await ensurePostgresSchema();
    await query(`UPDATE public.${table} SET status = $1 WHERE id = $2`, [status, id]);
    return;
  }

  if (hasSupabaseConfig()) {
    const sb = await getSupabaseAdminOrSessionClient();
    const { error } = await sb.from(table).update({ status }).eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }

  throw new Error("No database backend configured.");
}

export async function deleteInquiry(
  type: "booking" | "rental" | "message",
  id: string
): Promise<void> {
  const table =
    type === "booking" ? "bookings" : type === "rental" ? "rentals" : "contact_messages";

  if (hasPostgresConfig()) {
    await ensurePostgresSchema();
    await query(`DELETE FROM public.${table} WHERE id = $1`, [id]);
    return;
  }

  if (hasSupabaseConfig()) {
    const sb = await getSupabaseAdminOrSessionClient();
    const { error } = await sb.from(table).delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }

  throw new Error("No database backend configured.");
}

// ---------------------------------------------------------------------------
// Dashboard Analytics & Notifications (100% Real Data)
// ---------------------------------------------------------------------------

export interface DashboardSeriesPoint {
  dateKey: string;
  label: string;
  bookings: number;
  rentals: number;
  messages: number;
  total: number;
}

export interface RecentSubmissionItem {
  id: string;
  kind: "booking" | "rental" | "message";
  title: string;
  subtitle: string;
  status: string;
  iconType: "plane" | "mountain" | "car" | "bike" | "key" | "message";
  createdAt: string;
}

export interface DashboardPayload {
  stats: {
    totalBookings: number;
    totalRentals: number;
    totalMessages: number;
    unreadMessages: number;
    pendingCount: number;
    confirmedCount: number;
    uniqueCustomers: number;
    activePricesCount: number;
  };
  chartSeries: DashboardSeriesPoint[];
  recentSubmissions: RecentSubmissionItem[];
}

export async function getDashboardData(rangeDays: 7 | 30 = 7): Promise<DashboardPayload> {
  const [{ bookings, rentals, messages }, prices] = await Promise.all([
    listAllInquiries(),
    listPrices(),
  ]);

  const unreadMessages = messages.filter((m) => m.status === "unread").length;
  const pendingCount =
    bookings.filter((b) => b.status === "pending").length +
    rentals.filter((r) => r.status === "pending").length;
  const confirmedCount =
    bookings.filter((b) => b.status === "confirmed" || b.status === "completed").length +
    rentals.filter((r) => r.status === "confirmed" || r.status === "completed").length;

  const emails = new Set<string>();
  for (const b of bookings) if (b.email) emails.add(b.email.trim().toLowerCase());
  for (const r of rentals) if (r.email) emails.add(r.email.trim().toLowerCase());
  for (const m of messages) if (m.email) emails.add(m.email.trim().toLowerCase());

  const activePricesCount = prices.filter((p) => p.status === "Active").length;

  // Build daily series for last N days
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const seriesMap = new Map<string, DashboardSeriesPoint>();
  const chartSeries: DashboardSeriesPoint[] = [];

  for (let i = rangeDays - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    const dateKey = d.toISOString().slice(0, 10);
    const label =
      rangeDays === 7
        ? d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })
        : d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    const pt: DashboardSeriesPoint = {
      dateKey,
      label,
      bookings: 0,
      rentals: 0,
      messages: 0,
      total: 0,
    };
    seriesMap.set(dateKey, pt);
    chartSeries.push(pt);
  }

  for (const b of bookings) {
    const key = (b.created_at || "").slice(0, 10);
    const pt = seriesMap.get(key);
    if (pt) {
      pt.bookings += 1;
      pt.total += 1;
    }
  }
  for (const r of rentals) {
    const key = (r.created_at || "").slice(0, 10);
    const pt = seriesMap.get(key);
    if (pt) {
      pt.rentals += 1;
      pt.total += 1;
    }
  }
  for (const m of messages) {
    const key = (m.created_at || "").slice(0, 10);
    const pt = seriesMap.get(key);
    if (pt) {
      pt.messages += 1;
      pt.total += 1;
    }
  }

  // Recent submissions across all 3 sources
  const recent: RecentSubmissionItem[] = [];

  for (const b of bookings.slice(0, 8)) {
    const vLower = (b.vehicle || "").toLowerCase();
    const pickupLower = (b.pickup || "").toLowerCase();
    let iconType: RecentSubmissionItem["iconType"] = "car";
    if (pickupLower.includes("airport") || pickupLower.includes("flughafen") || b.flight_number) {
      iconType = "plane";
    } else if (vLower.includes("excursion") || pickupLower.includes("grossglockner")) {
      iconType = "mountain";
    } else if (vLower.includes("bike") || pickupLower.includes("bike")) {
      iconType = "bike";
    }
    recent.push({
      id: b.id,
      kind: "booking",
      title: `${b.full_name} · ${b.pickup} → ${b.dropoff}`,
      subtitle: `${b.date} · ${b.time} · ${b.vehicle}`,
      status: b.status,
      iconType,
      createdAt: b.created_at,
    });
  }

  for (const r of rentals.slice(0, 8)) {
    recent.push({
      id: r.id,
      kind: "rental",
      title: `${r.name} · Car Rental`,
      subtitle: `${r.pickup} (${r.start_date} → ${r.end_date})`,
      status: r.status,
      iconType: "key",
      createdAt: r.created_at,
    });
  }

  for (const m of messages.slice(0, 8)) {
    recent.push({
      id: m.id,
      kind: "message",
      title: `${m.name} · Contact Inquiry`,
      subtitle: m.message.slice(0, 60),
      status: m.status,
      iconType: "message",
      createdAt: m.created_at,
    });
  }

  recent.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return {
    stats: {
      totalBookings: bookings.length,
      totalRentals: rentals.length,
      totalMessages: messages.length,
      unreadMessages,
      pendingCount,
      confirmedCount,
      uniqueCustomers: emails.size,
      activePricesCount,
    },
    chartSeries,
    recentSubmissions: recent.slice(0, 6),
  };
}

export async function getNotificationsData() {
  const { bookings, rentals, messages } = await listAllInquiries();
  const actionRequiredCount =
    bookings.filter((b) => b.status === "pending").length +
    rentals.filter((r) => r.status === "pending").length +
    messages.filter((m) => m.status === "unread").length;

  return {
    bookings: bookings.slice(0, 3).map((b) => ({
      id: b.id,
      full_name: b.full_name,
      pickup: b.pickup,
      dropoff: b.dropoff,
      status: b.status,
      created_at: b.created_at,
    })),
    rentals: rentals.slice(0, 3).map((r) => ({
      id: r.id,
      name: r.name,
      pickup: r.pickup,
      status: r.status,
      created_at: r.created_at,
    })),
    messages: messages.slice(0, 3).map((m) => ({
      id: m.id,
      name: m.name,
      message: m.message,
      status: m.status,
      created_at: m.created_at,
    })),
    actionRequiredCount,
  };
}

// ---------------------------------------------------------------------------
// Dynamic Pricing
// ---------------------------------------------------------------------------

interface PriceDbRow {
  id: string;
  category: PricingEntry["category"];
  service: string;
  price: string;
  numeric_price: string | number;
  unit: string | null;
  status: "Active" | "Inactive";
  icon: PricingEntry["iconType"];
  description?: string | null;
}

function mapPriceRow(d: PriceDbRow): PricingEntry {
  return {
    id: d.id,
    category: d.category || "service",
    service: d.service,
    price: d.price,
    numericPrice: Number(d.numeric_price) || 0,
    unit: d.unit || undefined,
    status: d.status || "Active",
    iconType: d.icon || "car",
    description: d.description || undefined,
  };
}

export async function listPrices(): Promise<PricingEntry[]> {
  let mapped: PricingEntry[] = [];

  if (hasPostgresConfig()) {
    await ensurePostgresSchema();
    const res = await query<PriceDbRow>(
      `SELECT id, category, service, price, numeric_price, unit, status, icon, description
       FROM public.prices
       ORDER BY id ASC`
    );
    mapped = res.rows.map(mapPriceRow);
  } else if (hasSupabaseConfig()) {
    const sb = createAdminClient();
    const { data, error } = await sb
      .from("prices")
      .select("*")
      .order("id", { ascending: true });
    if (error) {
      throw new Error(error.message);
    }
    mapped = ((data as PriceDbRow[]) ?? []).map(mapPriceRow);
  } else {
    return DEFAULT_PRICES;
  }

  // If the DB was seeded without the 10 municipal taximeter rows (e.g. older Supabase seed),
  // include the official municipal taximeter defaults so Admin & /prices stay aligned.
  if (mapped.length > 0 && !mapped.some((p) => p.category === "taximeter")) {
    const taximeterDefaults = DEFAULT_PRICES.filter((p) => p.category === "taximeter");
    const defaultMetaById = new Map(DEFAULT_PRICES.map((d) => [d.id, d]));
    mapped = mapped.map((item) => {
      const def = defaultMetaById.get(item.id);
      return def?.description && !item.description
        ? { ...item, description: def.description }
        : item;
    });
    return [...mapped, ...taximeterDefaults];
  }

  // Enrich description from defaults if DB column doesn't have it yet
  const defaultMetaById = new Map(DEFAULT_PRICES.map((d) => [d.id, d]));
  return mapped.map((item) => {
    const def = defaultMetaById.get(item.id);
    return def?.description && !item.description
      ? { ...item, description: def.description }
      : item;
  });
}

export async function upsertPrice(entry: PricingEntry): Promise<void> {
  if (hasPostgresConfig()) {
    await ensurePostgresSchema();
    await query(
      `INSERT INTO public.prices (id, category, service, price, numeric_price, unit, status, icon, description, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now())
       ON CONFLICT (id) DO UPDATE SET
         category = EXCLUDED.category,
         service = EXCLUDED.service,
         price = EXCLUDED.price,
         numeric_price = EXCLUDED.numeric_price,
         unit = EXCLUDED.unit,
         status = EXCLUDED.status,
         icon = EXCLUDED.icon,
         description = EXCLUDED.description,
         updated_at = now()`,
      [
        entry.id,
        entry.category,
        entry.service,
        entry.price,
        Number(entry.numericPrice) || 0,
        entry.unit || null,
        entry.status || "Active",
        entry.iconType || "car",
        entry.description || null,
      ]
    );
    return;
  }

  if (hasSupabaseConfig()) {
    const sb = await getSupabaseAdminOrSessionClient();
    const payload: Record<string, unknown> = {
      id: entry.id,
      category: entry.category,
      service: entry.service,
      price: entry.price,
      numeric_price: Number(entry.numericPrice) || 0,
      unit: entry.unit || null,
      status: entry.status || "Active",
      icon: entry.iconType || "car",
      updated_at: new Date().toISOString(),
    };
    if (entry.description !== undefined) {
      payload.description = entry.description || null;
    }

    const { error } = await sb.from("prices").upsert(payload);
    if (error && error.message?.includes("description")) {
      delete payload.description;
      const retry = await sb.from("prices").upsert(payload);
      if (retry.error) throw new Error(retry.error.message);
      return;
    }
    if (error) throw new Error(error.message);
    return;
  }

  throw new Error("No database backend configured.");
}

export async function deletePrice(id: string): Promise<void> {
  if (hasPostgresConfig()) {
    await ensurePostgresSchema();
    await query(`DELETE FROM public.prices WHERE id = $1`, [id]);
    return;
  }

  if (hasSupabaseConfig()) {
    const sb = await getSupabaseAdminOrSessionClient();
    const { error } = await sb.from("prices").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }

  throw new Error("No database backend configured.");
}

// ---------------------------------------------------------------------------
// Site Settings (Admin <-> Customer Sync)
// ---------------------------------------------------------------------------

interface SettingsDbRow {
  company_name: string;
  support_email: string;
  phone_number: string;
  whatsapp_number: string;
  location: string;
  opening_hours: string;
  default_locale: "de" | "en" | "ar";
  logo_url: string | null;
  whatsapp_notifications: boolean;
  email_notifications: boolean;
}

function mapSettingsRow(row: Partial<SettingsDbRow>): SiteSettings {
  const loc = row.default_locale;
  return {
    companyName: row.company_name || DEFAULT_SITE_SETTINGS.companyName,
    supportEmail: row.support_email || DEFAULT_SITE_SETTINGS.supportEmail,
    phoneNumber: row.phone_number || DEFAULT_SITE_SETTINGS.phoneNumber,
    whatsappNumber: row.whatsapp_number || DEFAULT_SITE_SETTINGS.whatsappNumber,
    location: row.location || DEFAULT_SITE_SETTINGS.location,
    openingHours: row.opening_hours || DEFAULT_SITE_SETTINGS.openingHours,
    defaultLocale: loc === "en" || loc === "ar" || loc === "de" ? loc : DEFAULT_SITE_SETTINGS.defaultLocale,
    logoUrl: row.logo_url ?? null,
    whatsappNotifications:
      typeof row.whatsapp_notifications === "boolean"
        ? row.whatsapp_notifications
        : DEFAULT_SITE_SETTINGS.whatsappNotifications,
    emailNotifications:
      typeof row.email_notifications === "boolean"
        ? row.email_notifications
        : DEFAULT_SITE_SETTINGS.emailNotifications,
  };
}

const LOCAL_SETTINGS_FALLBACK_PATH = path.join(os.tmpdir(), "fcd-site-settings.json");

function readLocalSiteSettingsFallback(): SiteSettings {
  try {
    if (fs.existsSync(LOCAL_SETTINGS_FALLBACK_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_SETTINGS_FALLBACK_PATH, "utf8")) as Partial<SiteSettings>;
      return { ...DEFAULT_SITE_SETTINGS, ...parsed };
    }
  } catch {
    // ignore corrupted or unreadable fallback file
  }
  return DEFAULT_SITE_SETTINGS;
}

function writeLocalSiteSettingsFallback(input: SiteSettings): boolean {
  try {
    fs.writeFileSync(LOCAL_SETTINGS_FALLBACK_PATH, JSON.stringify(input), "utf8");
    return true;
  } catch {
    return false;
  }
}

export async function getSiteSettings(): Promise<{ settings: SiteSettings; tableAvailable: boolean }> {
  if (hasPostgresConfig()) {
    await ensurePostgresSchema();
    const res = await query<SettingsDbRow>(
      `SELECT company_name, support_email, phone_number, whatsapp_number, location, opening_hours,
              default_locale, logo_url, whatsapp_notifications, email_notifications
       FROM public.site_settings WHERE id = 'default' LIMIT 1`
    );
    if (res.rows[0]) {
      return { settings: mapSettingsRow(res.rows[0]), tableAvailable: true };
    }
    return { settings: DEFAULT_SITE_SETTINGS, tableAvailable: true };
  }

  if (hasSupabaseConfig()) {
    const sb = createAdminClient();
    const { data, error } = await sb
      .from("site_settings")
      .select("*")
      .eq("id", "default")
      .maybeSingle();

    if (error) {
      if (isMissingTableError(error)) {
        return { settings: readLocalSiteSettingsFallback(), tableAvailable: false };
      }
      throw new Error(error.message);
    }

    if (data) {
      return { settings: mapSettingsRow(data as SettingsDbRow), tableAvailable: true };
    }
    return { settings: DEFAULT_SITE_SETTINGS, tableAvailable: true };
  }

  return { settings: readLocalSiteSettingsFallback(), tableAvailable: false };
}

export async function upsertSiteSettings(input: SiteSettings): Promise<SiteSettings> {
  if (hasPostgresConfig()) {
    await ensurePostgresSchema();
    await query(
      `INSERT INTO public.site_settings (
         id, company_name, support_email, phone_number, whatsapp_number,
         location, opening_hours, default_locale, logo_url,
         whatsapp_notifications, email_notifications, updated_at
       ) VALUES ('default', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now())
       ON CONFLICT (id) DO UPDATE SET
         company_name = EXCLUDED.company_name,
         support_email = EXCLUDED.support_email,
         phone_number = EXCLUDED.phone_number,
         whatsapp_number = EXCLUDED.whatsapp_number,
         location = EXCLUDED.location,
         opening_hours = EXCLUDED.opening_hours,
         default_locale = EXCLUDED.default_locale,
         logo_url = EXCLUDED.logo_url,
         whatsapp_notifications = EXCLUDED.whatsapp_notifications,
         email_notifications = EXCLUDED.email_notifications,
         updated_at = now()`,
      [
        input.companyName,
        input.supportEmail,
        input.phoneNumber,
        input.whatsappNumber,
        input.location,
        input.openingHours,
        input.defaultLocale,
        input.logoUrl,
        input.whatsappNotifications,
        input.emailNotifications,
      ]
    );
    return input;
  }

  if (hasSupabaseConfig()) {
    const sb = await getSupabaseAdminOrSessionClient();
    const { error } = await sb.from("site_settings").upsert({
      id: "default",
      company_name: input.companyName,
      support_email: input.supportEmail,
      phone_number: input.phoneNumber,
      whatsapp_number: input.whatsappNumber,
      location: input.location,
      opening_hours: input.openingHours,
      default_locale: input.defaultLocale,
      logo_url: input.logoUrl,
      whatsapp_notifications: input.whatsappNotifications,
      email_notifications: input.emailNotifications,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      if (isMissingTableError(error)) {
        if (writeLocalSiteSettingsFallback(input)) {
          return input;
        }
        throw new Error(
          "Table public.site_settings does not exist in Supabase yet. Please run supabase/schema.sql in your Supabase SQL Editor."
        );
      }
      throw new Error(error.message);
    }
    return input;
  }

  if (writeLocalSiteSettingsFallback(input)) {
    return input;
  }
  throw new Error("No database backend configured.");
}

// ---------------------------------------------------------------------------
// Admin Team Members
// ---------------------------------------------------------------------------

export async function listTeamMembers(): Promise<{
  members: TeamMemberRow[];
  tableAvailable: boolean;
}> {
  if (hasPostgresConfig()) {
    await ensurePostgresSchema();
    const res = await query<TeamMemberRow>(
      `SELECT id, name, email, phone, role, status, created_at, updated_at
       FROM public.admin_users
       ORDER BY created_at ASC`
    );
    return { members: res.rows, tableAvailable: true };
  }

  if (hasSupabaseConfig()) {
    const sb = await getSupabaseAdminOrSessionClient();
    const { data, error } = await sb
      .from("admin_users")
      .select("*")
      .order("created_at", { ascending: true });

    if (error) {
      if (isMissingTableError(error)) {
        return { members: [], tableAvailable: false };
      }
      throw new Error(error.message);
    }

    return { members: (data as TeamMemberRow[]) ?? [], tableAvailable: true };
  }

  return { members: [], tableAvailable: false };
}

export async function createTeamMember(input: {
  name: string;
  email: string;
  phone: string;
  role: string;
}): Promise<TeamMemberRow> {
  if (hasPostgresConfig()) {
    await ensurePostgresSchema();
    const res = await query<TeamMemberRow>(
      `INSERT INTO public.admin_users (name, email, phone, role, status)
       VALUES ($1, $2, $3, $4, 'Active')
       RETURNING id, name, email, phone, role, status, created_at, updated_at`,
      [input.name, input.email.toLowerCase(), input.phone, input.role]
    );
    return res.rows[0];
  }

  if (hasSupabaseConfig()) {
    const sb = await getSupabaseAdminOrSessionClient();
    const { data, error } = await sb
      .from("admin_users")
      .insert({
        name: input.name,
        email: input.email.toLowerCase(),
        phone: input.phone,
        role: input.role,
        status: "Active",
      })
      .select("*")
      .single();

    if (error) {
      if (isMissingTableError(error)) {
        throw new Error(
          "Table public.admin_users does not exist in Supabase yet. Please run supabase/schema.sql in your Supabase SQL Editor."
        );
      }
      throw new Error(error.message);
    }
    return data as TeamMemberRow;
  }

  throw new Error("No database backend configured.");
}

export async function updateTeamMember(
  id: string,
  updates: { role?: string; status?: TeamMemberRow["status"] }
): Promise<void> {
  if (hasPostgresConfig()) {
    await ensurePostgresSchema();
    if (updates.role !== undefined && updates.status !== undefined) {
      await query(
        `UPDATE public.admin_users SET role = $1, status = $2, updated_at = now() WHERE id = $3`,
        [updates.role, updates.status, id]
      );
    } else if (updates.role !== undefined) {
      await query(`UPDATE public.admin_users SET role = $1, updated_at = now() WHERE id = $2`, [
        updates.role,
        id,
      ]);
    } else if (updates.status !== undefined) {
      await query(`UPDATE public.admin_users SET status = $1, updated_at = now() WHERE id = $2`, [
        updates.status,
        id,
      ]);
    }
    return;
  }

  if (hasSupabaseConfig()) {
    const sb = await getSupabaseAdminOrSessionClient();
    const { error } = await sb
      .from("admin_users")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }

  throw new Error("No database backend configured.");
}

export async function deleteTeamMember(id: string): Promise<void> {
  if (hasPostgresConfig()) {
    await ensurePostgresSchema();
    await query(`DELETE FROM public.admin_users WHERE id = $1`, [id]);
    return;
  }

  if (hasSupabaseConfig()) {
    const sb = await getSupabaseAdminOrSessionClient();
    const { error } = await sb.from("admin_users").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }

  throw new Error("No database backend configured.");
}
