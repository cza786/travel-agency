"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { MapPin, ExternalLink, Loader2, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { useCookieConsent } from "./CookieConsent";

export function GoogleMapSection() {
  const t = useTranslations("cookieBanner");
  const { consent, isHydrated, grantExternalMedia, openPreferences } = useCookieConsent();
  const [isLoading, setIsLoading] = useState(true);

  const embedUrl =
    "https://maps.google.com/maps?q=Zell%20am%20See,%20Austria&t=&z=13&ie=UTF8&iwloc=&output=embed";
  const directMapsUrl =
    "https://www.google.com/maps/place/Zell+am+See,+Austria/@47.323522,12.796853,13z";

  const canLoadMap = isHydrated && consent.externalMedia;

  return (
    <div className="relative w-full min-h-[280px] sm:min-h-[320px] md:h-[380px] lg:h-[420px] rounded-2xl sm:rounded-3xl overflow-hidden border border-white/15 shadow-2xl bg-[#0F1216]">
      {!canLoadMap ? (
        <div className="w-full h-full min-h-[280px] sm:min-h-[320px] md:min-h-[380px] lg:min-h-[420px] flex flex-col items-center justify-center p-6 sm:p-10 text-center bg-gradient-to-b from-[#12161D] to-[#090B0E]">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DFBA73]/10 border border-[#DFBA73]/30 text-[#DFBA73] text-[11px] font-semibold uppercase tracking-wider mb-4">
            <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{t("mapGate.badge")}</span>
          </div>

          <div className="w-12 h-12 rounded-2xl bg-graphite border border-hairline flex items-center justify-center mb-3 shadow-lg">
            <MapPin className="w-6 h-6 text-[#DFBA73]" strokeWidth={1.75} />
          </div>

          <h3 className="text-base sm:text-lg font-bold text-white mb-2">
            {t("mapGate.title")}
          </h3>

          <p className="text-xs sm:text-sm text-silver-muted max-w-lg leading-relaxed mb-6">
            {t("mapGate.description")}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={grantExternalMedia}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#DFBA73] via-[#E8CD90] to-[#DFBA73] hover:brightness-105 text-obsidian font-bold text-xs sm:text-sm shadow-lg transition-all cursor-pointer"
            >
              <MapPin className="w-4 h-4" strokeWidth={2} />
              <span>{t("mapGate.loadButton")}</span>
            </button>

            <button
              type="button"
              onClick={openPreferences}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-graphite border border-hairline hover:border-platinum-dark text-platinum-mid hover:text-white text-xs font-semibold transition-all cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{t("mapGate.settingsButton")}</span>
            </button>

            <a
              href={directMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-obsidian/80 border border-white/15 hover:border-[#DFBA73]/60 text-white/90 hover:text-[#DFBA73] text-xs font-medium transition-all"
            >
              <span>{t("mapGate.openExternal")}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      ) : (
        <>
          {isLoading && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#0F1216] text-silver-muted gap-3">
              <Loader2 className="w-7 h-7 text-[#DFBA73] animate-spin" />
              <span className="text-xs sm:text-sm font-medium tracking-wide">
                Google Maps...
              </span>
            </div>
          )}

          <iframe
            src={embedUrl}
            width="100%"
            height="100%"
            style={{ border: 0 }}
            allowFullScreen
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            title="Google Map Zell am See, Austria"
            onLoad={() => setIsLoading(false)}
            className="w-full h-full border-0 transition-opacity duration-500"
          />

          <a
            href={directMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("mapGate.openExternal")}
            className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-20 bg-obsidian/90 hover:bg-obsidian backdrop-blur-md border border-white/20 hover:border-[#DFBA73] rounded-lg px-3 py-1.5 text-xs text-white/95 hover:text-[#DFBA73] transition-all shadow-xl flex items-center gap-1.5 group cursor-pointer"
          >
            <span className="font-medium text-[11px] sm:text-xs tracking-wide">Google Maps</span>
            <ExternalLink className="w-3 h-3 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </a>
        </>
      )}
    </div>
  );
}
