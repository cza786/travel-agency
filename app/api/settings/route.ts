import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/app/admin/actions/auth";
import { getSiteSettings, upsertSiteSettings } from "@/lib/store";
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from "@/lib/settings";

export async function GET() {
  try {
    const result = await getSiteSettings();
    return NextResponse.json(result);
  } catch (err) {
    console.warn("GET /api/settings fallback:", err);
    return NextResponse.json({ settings: DEFAULT_SITE_SETTINGS, tableAvailable: false });
  }
}

export async function PUT(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<SiteSettings>;
    const current = (await getSiteSettings()).settings;

    const merged: SiteSettings = {
      companyName: (body.companyName ?? current.companyName).trim() || DEFAULT_SITE_SETTINGS.companyName,
      supportEmail: (body.supportEmail ?? current.supportEmail).trim() || DEFAULT_SITE_SETTINGS.supportEmail,
      phoneNumber: (body.phoneNumber ?? current.phoneNumber).trim() || DEFAULT_SITE_SETTINGS.phoneNumber,
      whatsappNumber:
        (body.whatsappNumber ?? body.phoneNumber ?? current.whatsappNumber).replace(/[^0-9]/g, "") ||
        DEFAULT_SITE_SETTINGS.whatsappNumber,
      location: (body.location ?? current.location).trim() || DEFAULT_SITE_SETTINGS.location,
      openingHours: (body.openingHours ?? current.openingHours).trim() || DEFAULT_SITE_SETTINGS.openingHours,
      defaultLocale:
        body.defaultLocale === "en" || body.defaultLocale === "ar" || body.defaultLocale === "de"
          ? body.defaultLocale
          : current.defaultLocale,
      logoUrl:
        body.logoUrl !== undefined
          ? typeof body.logoUrl === "string"
            ? body.logoUrl.trim() || null
            : null
          : current.logoUrl,
      whatsappNotifications:
        typeof body.whatsappNotifications === "boolean"
          ? body.whatsappNotifications
          : current.whatsappNotifications,
      emailNotifications:
        typeof body.emailNotifications === "boolean"
          ? body.emailNotifications
          : current.emailNotifications,
    };

    const saved = await upsertSiteSettings(merged);
    return NextResponse.json({ success: true, settings: saved });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save settings.";
    console.error("PUT /api/settings error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
