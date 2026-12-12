import React from "react";
import type { Metadata } from "next";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { LegalPageShell } from "@/components/LegalPageShell";
import { OpenCookieSettingsButton } from "@/components/OpenCookieSettingsButton";
import { getSiteSettings } from "@/lib/store";
import { DEFAULT_SITE_SETTINGS, getContactPhoneNumbers, normalizeTelHref } from "@/lib/settings";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "legal.privacy" });

  return {
    title: t("metaTitle"),
    description: t("metaDesc"),
    alternates: {
      canonical: `/${locale}/privacy`,
      languages: {
        de: "/de/privacy",
        en: "/en/privacy",
        ar: "/ar/privacy",
      },
    },
  };
}

interface CookieRow {
  name: string;
  purpose: string;
  category: string;
  duration: string;
}

export default async function PrivacyPolicyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("legal.privacy");
  const tLegal = await getTranslations("legal");

  let settings = DEFAULT_SITE_SETTINGS;
  try {
    const res = await getSiteSettings();
    settings = res.settings;
  } catch {
    settings = DEFAULT_SITE_SETTINGS;
  }

  const cookieRows = t.raw("cookieRows") as CookieRow[];

  return (
    <LegalPageShell
      badge={t("badge")}
      title={t("title")}
      subtitle={t("subtitle")}
      lastUpdated={tLegal("lastUpdated")}
      backLabel={tLegal("backToHome")}
    >
      {/* 1. Data Controller */}
      <section className="rounded-2xl sm:rounded-3xl border border-hairline bg-graphite p-6 sm:p-8 shadow-xl space-y-3">
        <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
          {t("s1Title")}
        </h2>
        <p className="text-xs sm:text-sm text-silver-muted leading-relaxed">
          {t("s1Text")}
        </p>
        <div className="rounded-xl bg-obsidian border border-hairline p-4 text-xs sm:text-sm text-platinum-mid space-y-1">
          <div className="font-bold text-white">{settings.companyName}</div>
          <div>{settings.location}</div>
          {getContactPhoneNumbers(settings.phoneNumber).map((phoneNumber) => (
            <div key={phoneNumber}>
              <a
                href={normalizeTelHref(phoneNumber)}
                className="hover:text-[#DFBA73] transition-colors"
              >
                {phoneNumber}
              </a>
            </div>
          ))}
          <div>
            <a
              href={`mailto:${settings.supportEmail}`}
              className="hover:text-[#DFBA73] underline underline-offset-4 transition-colors"
            >
              {settings.supportEmail}
            </a>
          </div>
        </div>
      </section>

      {/* 2. Hosting & Speed Insights */}
      <section className="rounded-2xl sm:rounded-3xl border border-hairline bg-graphite p-6 sm:p-8 shadow-xl space-y-3">
        <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
          {t("s2Title")}
        </h2>
        <p className="text-xs sm:text-sm text-silver-muted leading-relaxed">
          {t("s2Text1")}
        </p>
        <p className="text-xs sm:text-sm text-silver-muted leading-relaxed">
          {t("s2Text2")}
        </p>
      </section>

      {/* 3. Bookings, Rentals, Contact Forms */}
      <section className="rounded-2xl sm:rounded-3xl border border-hairline bg-graphite p-6 sm:p-8 shadow-xl space-y-3">
        <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
          {t("s3Title")}
        </h2>
        <p className="text-xs sm:text-sm text-silver-muted leading-relaxed">
          {t("s3Text1")}
        </p>
        <p className="text-xs sm:text-sm text-silver-muted leading-relaxed">
          {t("s3Text2")}
        </p>
      </section>

      {/* 4. WhatsApp */}
      <section className="rounded-2xl sm:rounded-3xl border border-hairline bg-graphite p-6 sm:p-8 shadow-xl space-y-3">
        <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
          {t("s4Title")}
        </h2>
        <p className="text-xs sm:text-sm text-silver-muted leading-relaxed">
          {t("s4Text")}
        </p>
      </section>

      {/* 5. Address Autocomplete */}
      <section className="rounded-2xl sm:rounded-3xl border border-hairline bg-graphite p-6 sm:p-8 shadow-xl space-y-3">
        <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
          {t("s5Title")}
        </h2>
        <p className="text-xs sm:text-sm text-silver-muted leading-relaxed">
          {t("s5Text")}
        </p>
      </section>

      {/* 6. Google Maps */}
      <section className="rounded-2xl sm:rounded-3xl border border-hairline bg-graphite p-6 sm:p-8 shadow-xl space-y-3">
        <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
          {t("s6Title")}
        </h2>
        <p className="text-xs sm:text-sm text-silver-muted leading-relaxed">
          {t("s6Text")}
        </p>
      </section>

      {/* 7. Cookies & Local Storage + Live Settings Trigger */}
      <section className="rounded-2xl sm:rounded-3xl border border-hairline bg-graphite p-6 sm:p-8 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            {t("s7Title")}
          </h2>
          <OpenCookieSettingsButton />
        </div>
        <p className="text-xs sm:text-sm text-silver-muted leading-relaxed">
          {t("s7Text")}
        </p>

        <div className="overflow-x-auto rounded-xl border border-hairline bg-obsidian">
          <table className="w-full text-left rtl:text-right border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-hairline bg-obsidian-soft text-platinum-dark">
                <th className="py-3 px-4 font-semibold">{t("cookieTableHeaders.name")}</th>
                <th className="py-3 px-4 font-semibold">{t("cookieTableHeaders.purpose")}</th>
                <th className="py-3 px-4 font-semibold">{t("cookieTableHeaders.category")}</th>
                <th className="py-3 px-4 font-semibold">{t("cookieTableHeaders.duration")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline/50">
              {cookieRows.map((row) => (
                <tr key={row.name} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-4 font-mono text-white font-semibold whitespace-nowrap">
                    {row.name}
                  </td>
                  <td className="py-3 px-4 text-silver-muted leading-relaxed">
                    {row.purpose}
                  </td>
                  <td className="py-3 px-4 text-[#DFBA73] font-medium whitespace-nowrap">
                    {row.category}
                  </td>
                  <td className="py-3 px-4 text-platinum-dark whitespace-nowrap">
                    {row.duration}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 8. Data Subject Rights */}
      <section className="rounded-2xl sm:rounded-3xl border border-hairline bg-graphite p-6 sm:p-8 shadow-xl space-y-3">
        <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
          {t("s8Title")}
        </h2>
        <p className="text-xs sm:text-sm text-silver-muted leading-relaxed">
          {t("s8Text1")}
        </p>
        <p className="text-xs sm:text-sm text-silver-muted leading-relaxed">
          {t("s8Text2")}
        </p>
      </section>
    </LegalPageShell>
  );
}
