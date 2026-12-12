export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://taxizell.at"
).replace(/\/+$/, "");

export interface SiteSettings {
  companyName: string;
  supportEmail: string;
  phoneNumber: string;
  whatsappNumber: string;
  location: string;
  openingHours: string;
  defaultLocale: "de" | "en" | "ar";
  logoUrl: string | null;
  whatsappNotifications: boolean;
  emailNotifications: boolean;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  companyName: "First Class Drive",
  supportEmail: "info@taxizell.at",
  phoneNumber: "+43 660 2276300",
  whatsappNumber: "436602276300",
  location: "Zell am See, Österreich",
  openingHours: "24/7",
  defaultLocale: "de",
  logoUrl: null,
  whatsappNotifications: true,
  emailNotifications: true,
};

const SETTINGS_STORAGE_KEY = "fcd_live_site_settings";
export const SETTINGS_SYNC_EVENT = "fcd_settings_updated";
const SETTINGS_CHANNEL_NAME = "fcd_settings_channel";

export const SECONDARY_PHONE_NUMBER = "+43 664 5270450";

export function getContactPhoneNumbers(primaryPhoneNumber: string): string[] {
  return normalizeTelHref(primaryPhoneNumber) === normalizeTelHref(SECONDARY_PHONE_NUMBER)
    ? [primaryPhoneNumber]
    : [primaryPhoneNumber, SECONDARY_PHONE_NUMBER];
}

export function normalizeTelHref(phone: string): string {
  const cleaned = phone.replace(/[^0-9+]/g, "");
  return `tel:${cleaned.startsWith("+") ? cleaned : `+${cleaned}`}`;
}

export function normalizeWhatsAppDigits(phone: string): string {
  return phone.replace(/[^0-9]/g, "");
}

export function broadcastSettingsUpdate(settings: SiteSettings): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent(SETTINGS_SYNC_EVENT, { detail: settings }));
  if (typeof BroadcastChannel !== "undefined") {
    try {
      const ch = new BroadcastChannel(SETTINGS_CHANNEL_NAME);
      ch.postMessage(settings);
      ch.close();
    } catch {
      // ignore
    }
  }
}

export async function getLiveSiteSettings(): Promise<SiteSettings> {
  if (typeof window !== "undefined") {
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as { settings?: SiteSettings };
        if (json.settings) {
          try {
            localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(json.settings));
          } catch {
            // ignore
          }
          return json.settings;
        }
      }
    } catch {
      // ignore and fall back
    }

    try {
      const cached = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (cached) {
        return { ...DEFAULT_SITE_SETTINGS, ...(JSON.parse(cached) as Partial<SiteSettings>) };
      }
    } catch {
      // ignore
    }
  }

  return DEFAULT_SITE_SETTINGS;
}

export async function updateLiveSiteSettings(
  settings: SiteSettings
): Promise<{ success: boolean; settings?: SiteSettings; error?: string }> {
  const res = await fetch("/api/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(settings),
  });

  if (!res.ok) {
    const errJson = (await res.json().catch(() => ({}))) as { error?: string };
    return {
      success: false,
      error: errJson.error || `Failed to save settings (HTTP ${res.status})`,
    };
  }

  const data = (await res.json()) as { settings?: SiteSettings };
  const saved = data.settings ?? settings;
  broadcastSettingsUpdate(saved);
  return { success: true, settings: saved };
}
