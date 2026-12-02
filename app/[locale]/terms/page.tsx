import React from "react";
import type { Metadata } from "next";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { LegalPageShell } from "@/components/LegalPageShell";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "legal.terms" });

  return {
    title: t("metaTitle"),
    description: t("metaDesc"),
    alternates: {
      canonical: `/${locale}/terms`,
      languages: {
        de: "/de/terms",
        en: "/en/terms",
        ar: "/ar/terms",
      },
    },
  };
}

interface TermsSection {
  title: string;
  body: string;
}

export default async function TermsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("legal.terms");
  const tLegal = await getTranslations("legal");
  const sections = t.raw("sections") as TermsSection[];

  return (
    <LegalPageShell
      badge={t("badge")}
      title={t("title")}
      subtitle={t("subtitle")}
      lastUpdated={tLegal("lastUpdated")}
      backLabel={tLegal("backToHome")}
    >
      {sections.map((section) => (
        <section
          key={section.title}
          className="rounded-2xl sm:rounded-3xl border border-hairline bg-graphite p-6 sm:p-8 shadow-xl space-y-3"
        >
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            {section.title}
          </h2>
          <p className="text-xs sm:text-sm text-silver-muted leading-relaxed">
            {section.body}
          </p>
        </section>
      ))}
    </LegalPageShell>
  );
}
