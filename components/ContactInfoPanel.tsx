"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { Phone, Mail, MapPin, Clock } from "lucide-react";
import { useSiteSettings } from "@/lib/useSiteSettings";
import { getContactPhoneNumbers, normalizeTelHref } from "@/lib/settings";

export function ContactInfoPanel() {
  const t = useTranslations("contact");
  const { settings } = useSiteSettings();

  return (
    <div className="space-y-8 sm:space-y-10 text-left rtl:text-right">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight mb-6">
          {t("infoTitle")}
        </h2>

        <div className="space-y-5">
          {getContactPhoneNumbers(settings.phoneNumber).map((phoneNumber) => (
            <a
              key={phoneNumber}
              href={normalizeTelHref(phoneNumber)}
              className="flex items-center gap-4 text-platinum-light hover:text-white transition-colors group"
            >
              <div className="w-9 h-9 rounded-full bg-graphite/60 border border-white/10 flex items-center justify-center shrink-0 group-hover:border-[#DFBA73]/60 transition-colors">
                <Phone className="w-4 h-4 text-[#DFBA73] shrink-0" strokeWidth={1.8} />
              </div>
              <span className="text-sm sm:text-base font-medium tracking-wide">
                {phoneNumber}
              </span>
            </a>
          ))}

          <a
            href={`mailto:${settings.supportEmail}`}
            className="flex items-center gap-4 text-platinum-light hover:text-white transition-colors group"
          >
            <div className="w-9 h-9 rounded-full bg-graphite/60 border border-white/10 flex items-center justify-center shrink-0 group-hover:border-[#DFBA73]/60 transition-colors">
              <Mail className="w-4 h-4 text-[#DFBA73] shrink-0" strokeWidth={1.8} />
            </div>
            <span className="text-sm sm:text-base font-medium tracking-wide">
              {settings.supportEmail}
            </span>
          </a>

          <div className="flex items-center gap-4 text-platinum-light">
            <div className="w-9 h-9 rounded-full bg-graphite/60 border border-white/10 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4 text-[#DFBA73] shrink-0" strokeWidth={1.8} />
            </div>
            <span className="text-sm sm:text-base font-medium tracking-wide">
              {settings.location}
            </span>
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight mb-4">
          {t("openingHoursTitle")}
        </h3>

        <div className="flex items-center gap-4 text-platinum-light">
          <div className="w-9 h-9 rounded-full bg-graphite/60 border border-white/10 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4 text-[#DFBA73] shrink-0" strokeWidth={1.8} />
          </div>
          <span className="text-sm sm:text-base font-medium tracking-wide">
            {settings.openingHours === "24/7" ? t("openingHoursValue") : settings.openingHours}
          </span>
        </div>
      </div>
    </div>
  );
}
