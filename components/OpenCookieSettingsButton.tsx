"use client";

import React from "react";
import { SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCookieConsent } from "./CookieConsent";

export function OpenCookieSettingsButton({
  className = "",
}: {
  className?: string;
}) {
  const t = useTranslations("legal");
  const { openPreferences } = useCookieConsent();

  return (
    <button
      type="button"
      onClick={openPreferences}
      className={
        className ||
        "inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#DFBA73] via-[#E8CD90] to-[#DFBA73] hover:brightness-105 text-obsidian font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer"
      }
    >
      <SlidersHorizontal className="w-4 h-4 shrink-0" strokeWidth={1.8} />
      <span>{t("openCookieSettings")}</span>
    </button>
  );
}
