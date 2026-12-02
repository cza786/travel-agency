"use client";

import React from "react";
import { Link } from "@/i18n/routing";
import { useTranslations } from "next-intl";

interface FormPrivacyConsentProps {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  includeTerms?: boolean;
  disabled?: boolean;
}

export function FormPrivacyConsent({
  id,
  checked,
  onChange,
  includeTerms = true,
  disabled = false,
}: FormPrivacyConsentProps) {
  const t = useTranslations("legal.formConsent");

  return (
    <label
      htmlFor={id}
      className="flex items-start gap-2.5 p-3 rounded-xl bg-obsidian/70 border border-hairline/80 text-xs text-silver-muted leading-relaxed cursor-pointer hover:border-platinum-dark/50 transition-colors"
    >
      <input
        id={id}
        type="checkbox"
        required
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 w-4 h-4 rounded accent-[#DFBA73] shrink-0 cursor-pointer"
      />
      <span>
        {t("labelPrefix")}{" "}
        <Link
          href="/privacy"
          className="text-white hover:text-[#DFBA73] underline underline-offset-4 transition-colors"
        >
          {t("privacyLink")}
        </Link>{" "}
        {t("labelMiddle")}
        {includeTerms && (
          <>
            {" "}
            {t("termsPrefix")}{" "}
            <Link
              href="/terms"
              className="text-white hover:text-[#DFBA73] underline underline-offset-4 transition-colors"
            >
              {t("termsLink")}
            </Link>
            .
          </>
        )}
      </span>
    </label>
  );
}
