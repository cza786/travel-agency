import React from "react";
import type { Metadata } from "next";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { Building2, Scale, ShieldAlert, FileText } from "lucide-react";
import { LegalPageShell } from "@/components/LegalPageShell";
import { getSiteSettings } from "@/lib/store";
import { DEFAULT_SITE_SETTINGS, SITE_URL, getContactPhoneNumbers, normalizeTelHref } from "@/lib/settings";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "legal.imprint" });

  return {
    title: t("metaTitle"),
    description: t("metaDesc"),
    alternates: {
      canonical: `/${locale}/impressum`,
      languages: {
        de: "/de/impressum",
        en: "/en/impressum",
        ar: "/ar/impressum",
      },
    },
  };
}

export default async function ImpressumPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("legal.imprint");
  const tLegal = await getTranslations("legal");

  let settings = DEFAULT_SITE_SETTINGS;
  try {
    const res = await getSiteSettings();
    settings = res.settings;
  } catch {
    settings = DEFAULT_SITE_SETTINGS;
  }

  const companyRows: { label: string; value: string; href?: string }[] = [
    { label: t("companyNameLabel"), value: settings.companyName },
    { label: t("legalFormLabel"), value: t("legalFormValue") },
    { label: t("addressLabel"), value: t("addressPlaceholder") },
    ...getContactPhoneNumbers(settings.phoneNumber).map((phoneNumber) => ({
      label: t("phoneLabel"),
      value: phoneNumber,
      href: normalizeTelHref(phoneNumber),
    })),
    {
      label: t("emailLabel"),
      value: settings.supportEmail,
      href: `mailto:${settings.supportEmail}`,
    },
    {
      label: t("websiteLabel"),
      value: SITE_URL,
      href: SITE_URL,
    },
  ];

  const tradeRows = [
    { label: t("businessPurposeLabel"), value: t("businessPurposeValue") },
    { label: t("vatIdLabel"), value: t("vatIdValue") },
    { label: t("registerLabel"), value: t("registerValue") },
    { label: t("gisaLabel"), value: t("gisaValue") },
    { label: t("authorityLabel"), value: t("authorityValue") },
    { label: t("chamberLabel"), value: t("chamberValue") },
    { label: t("regulationsLabel"), value: t("regulationsValue") },
  ];

  return (
    <LegalPageShell
      badge={t("badge")}
      title={t("title")}
      subtitle={t("subtitle")}
      lastUpdated={tLegal("lastUpdated")}
      backLabel={tLegal("backToHome")}
    >
      {/* Operator verification reminder for placeholder statutory fields */}
      <div className="rounded-2xl border border-[#DFBA73]/40 bg-[#DFBA73]/10 p-4 sm:p-5 flex items-start gap-3 text-xs sm:text-sm text-[#F5E2B3]">
        <ShieldAlert className="w-5 h-5 text-[#DFBA73] shrink-0 mt-0.5" strokeWidth={1.75} />
        <p className="leading-relaxed">{tLegal("placeholderNotice")}</p>
      </div>

      {/* Company & Media Owner Details */}
      <section className="rounded-2xl sm:rounded-3xl border border-hairline bg-graphite p-6 sm:p-8 shadow-xl space-y-5">
        <div className="flex items-center gap-3 border-b border-hairline/60 pb-4">
          <div className="w-9 h-9 rounded-xl bg-obsidian border border-hairline flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4 text-[#DFBA73]" strokeWidth={1.75} />
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            {t("companySectionTitle")}
          </h2>
        </div>

        <dl className="divide-y divide-hairline/50">
          {companyRows.map((row) => (
            <div
              key={row.href ?? row.label}
              className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-4 text-xs sm:text-sm"
            >
              <dt className="font-semibold text-silver-muted">{row.label}</dt>
              <dd className="sm:col-span-2 text-white font-medium break-words">
                {row.href ? (
                  <a
                    href={row.href}
                    className="hover:text-[#DFBA73] underline underline-offset-4 transition-colors"
                  >
                    {row.value}
                  </a>
                ) : (
                  row.value
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Trade License & Regulatory Details */}
      <section className="rounded-2xl sm:rounded-3xl border border-hairline bg-graphite p-6 sm:p-8 shadow-xl space-y-5">
        <div className="flex items-center gap-3 border-b border-hairline/60 pb-4">
          <div className="w-9 h-9 rounded-xl bg-obsidian border border-hairline flex items-center justify-center shrink-0">
            <Scale className="w-4 h-4 text-[#DFBA73]" strokeWidth={1.75} />
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            {t("tradeSectionTitle")}
          </h2>
        </div>

        <dl className="divide-y divide-hairline/50">
          {tradeRows.map((row) => (
            <div
              key={row.label}
              className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-4 text-xs sm:text-sm"
            >
              <dt className="font-semibold text-silver-muted">{row.label}</dt>
              <dd className="sm:col-span-2 text-platinum-mid leading-relaxed break-words">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Consumer Dispute Resolution */}
      <section className="rounded-2xl sm:rounded-3xl border border-hairline bg-graphite p-6 sm:p-8 shadow-xl space-y-3">
        <div className="flex items-center gap-3">
          <FileText className="w-5 h-5 text-[#DFBA73] shrink-0" strokeWidth={1.75} />
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            {t("disputeSectionTitle")}
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-silver-muted leading-relaxed">
          {t("disputeText")}
        </p>
      </section>

      {/* Disclaimer & Copyright */}
      <section className="rounded-2xl sm:rounded-3xl border border-hairline bg-graphite p-6 sm:p-8 shadow-xl space-y-3">
        <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
          {t("liabilitySectionTitle")}
        </h2>
        <p className="text-xs sm:text-sm text-silver-muted leading-relaxed">
          {t("liabilityText1")}
        </p>
        <p className="text-xs sm:text-sm text-silver-muted leading-relaxed">
          {t("liabilityText2")}
        </p>
      </section>
    </LegalPageShell>
  );
}
