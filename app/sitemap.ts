import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { SITE_URL } from "@/lib/settings";

const PUBLIC_PATHS = [
  "",
  "/services",
  "/services/airport-transfers",
  "/services/panoramic-excursions",
  "/services/bicycle-transfers",
  "/services/vip-chauffeur-taxi",
  "/services/car-rental",
  "/prices",
  "/about",
  "/contact",
  "/booking",
  "/impressum",
  "/privacy",
  "/terms",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];

  for (const path of PUBLIC_PATHS) {
    const languages = Object.fromEntries(
      routing.locales.map((loc) => [loc, `${SITE_URL}/${loc}${path}`])
    );

    const priority =
      path === ""
        ? 1.0
        : path === "/impressum" || path === "/privacy" || path === "/terms"
        ? 0.4
        : 0.8;

    const changeFrequency =
      path === "" ? "weekly" : path === "/prices" ? "weekly" : "monthly";

    for (const locale of routing.locales) {
      entries.push({
        url: `${SITE_URL}/${locale}${path}`,
        lastModified: now,
        changeFrequency,
        priority,
        alternates: {
          languages,
        },
      });
    }
  }

  return entries;
}
