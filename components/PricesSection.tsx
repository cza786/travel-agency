"use client";

import React from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import {
  Plane,
  Building2,
  Mountain,
  Info,
  Route,
  MapPin,
  Gauge,
  Coins,
  ArrowRight,
  Link2,
  Users,
  Car,
  Briefcase,
  Bike,
} from "lucide-react";
import { useBookingModal } from "./BookingModal";
import { useLivePricing } from "@/lib/useLivePricing";
import { DEFAULT_PRICES, type PricingEntry } from "@/lib/pricing";

const DEFAULT_PRICE_MAP = new Map(DEFAULT_PRICES.map((p) => [p.id, p]));

const FIXED_ROUTE_ORDER = [
  "szg-zas",
  "szg-saalbach",
  "muc-zas",
  "muc-saalbach",
  "inn-zas",
  "mil-zas",
  "inl-zas",
  "vie-zas",
];

const BUILTIN_ROUTE_META: Record<
  string,
  { fromKey: string; toKey: string; distanceKm: number; iconType: "plane" | "city" | "mountain" }
> = {
  "szg-zas": { fromKey: "routeSalzburgAirport", toKey: "routeZellAmSeeKaprun", distanceKm: 80, iconType: "plane" },
  "szg-saalbach": { fromKey: "routeSalzburgAirport", toKey: "routeSaalbach", distanceKm: 88, iconType: "plane" },
  "muc-zas": { fromKey: "routeMunichAirport", toKey: "routeZellAmSeeKaprun", distanceKm: 215, iconType: "plane" },
  "muc-saalbach": { fromKey: "routeMunichAirport", toKey: "routeSaalbach", distanceKm: 225, iconType: "plane" },
  "vie-zas": { fromKey: "routeViennaAirport", toKey: "routeZellAmSeeKaprun", distanceKm: 395, iconType: "plane" },
  "mil-zas": { fromKey: "routeMilan", toKey: "routeZellAmSeeKaprun", distanceKm: 480, iconType: "city" },
  "inl-zas": { fromKey: "routeInterlaken", toKey: "routeZellAmSee", distanceKm: 490, iconType: "mountain" },
  "inn-zas": { fromKey: "routeInnsbruckAirport", toKey: "routeZellAmSeeKaprun", distanceKm: 145, iconType: "plane" },
};

function splitRouteName(service: string): { from: string; to: string | null } {
  const parts = service.split(/\s*(?:→|↔|->)\s*/);
  if (parts.length >= 2) {
    return { from: parts[0].trim(), to: parts.slice(1).join(" → ").trim() };
  }
  return { from: service, to: null };
}

export function PricesSection() {
  const t = useTranslations("prices");
  const tCommon = useTranslations("common");
  const { openBooking } = useBookingModal();
  const { prices, getActiveByCategory } = useLivePricing();

  const fixedRoutes = [...getActiveByCategory("fixed_route")].sort((a, b) => {
    const idxA = FIXED_ROUTE_ORDER.indexOf(a.id);
    const idxB = FIXED_ROUTE_ORDER.indexOf(b.id);
    if (idxA === -1 && idxB === -1) return 0;
    if (idxA === -1) return 1;
    if (idxB === -1) return -1;
    return idxA - idxB;
  });
  const kmRates = getActiveByCategory("km_rate");
  const taximeterRates = getActiveByCategory("taximeter");

  const kmShort = kmRates.find((p) => p.id === "km-short") ?? kmRates[0];
  const kmLong = kmRates.find((p) => p.id === "km-long") ?? kmRates[1];

  const getTaximeterItem = (id: string) =>
    taximeterRates.find((p) => p.id === id);

  const knownTaximeterIds = new Set([
    "saalbach-base-day",
    "saalbach-base-night",
    "saalbach-dist-1",
    "saalbach-dist-2",
    "saalbach-time",
    "zell-base-day",
    "zell-base-night",
    "zell-dist",
    "zell-time",
    "zell-surcharge",
  ]);
  const extraTaximeterItems = taximeterRates.filter((p) => !knownTaximeterIds.has(p.id));

  const renderEntryIcon = (entry: PricingEntry) => {
    const meta = BUILTIN_ROUTE_META[entry.id];
    if (meta?.iconType === "city") {
      return <Building2 className="w-4 h-4 sm:w-5 sm:h-5 text-platinum-light" strokeWidth={1.5} />;
    }
    switch (entry.iconType) {
      case "plane":
        return <Plane className="w-4 h-4 sm:w-5 sm:h-5 text-platinum-light" strokeWidth={1.5} />;
      case "mountain":
        return <Mountain className="w-4 h-4 sm:w-5 sm:h-5 text-platinum-light" strokeWidth={1.5} />;
      case "briefcase":
        return <Briefcase className="w-4 h-4 sm:w-5 sm:h-5 text-platinum-light" strokeWidth={1.5} />;
      case "users":
        return <Users className="w-4 h-4 sm:w-5 sm:h-5 text-platinum-light" strokeWidth={1.5} />;
      case "bike":
        return <Bike className="w-4 h-4 sm:w-5 sm:h-5 text-platinum-light" strokeWidth={1.5} />;
      case "car":
      default:
        return <Car className="w-4 h-4 sm:w-5 sm:h-5 text-platinum-light" strokeWidth={1.5} />;
    }
  };

  const renderFixedRouteTitle = (entry: PricingEntry) => {
    const meta = BUILTIN_ROUTE_META[entry.id];
    const def = DEFAULT_PRICE_MAP.get(entry.id);
    if (meta && def && entry.service === def.service) {
      return {
        from: t(meta.fromKey),
        to: t(meta.toKey),
        distanceKm: meta.distanceKm,
      };
    }
    const split = splitRouteName(entry.service);
    return {
      from: split.from,
      to: split.to,
      distanceKm: meta?.distanceKm,
    };
  };

  return (
    <div className="w-full space-y-8 sm:space-y-12">
      {/* 1. Fixed Price Table (Synced live from Admin Pricing) */}
      {fixedRoutes.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-graphite border border-hairline flex items-center justify-center shrink-0">
              <span className="text-xs">🏷️</span>
            </div>
            <div>
              <h3 className="text-base sm:text-lg md:text-xl font-bold text-white">
                {t("fixedSectionTitle")}
              </h3>
              <p className="text-xs sm:text-sm text-silver-muted">
                {t("fixedSectionSubtitle")}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:gap-3">
            {fixedRoutes.map((route) => {
              const info = renderFixedRouteTitle(route);
              const pickup = info.from;
              const dropoff = info.to || route.service;

              return (
                <div
                  key={route.id}
                  onClick={() => openBooking({ pickup, dropoff })}
                  className="group relative flex items-center justify-between bg-graphite hover:bg-graphite-elevated border border-hairline rounded-xl sm:rounded-2xl overflow-hidden cursor-pointer transition-all duration-200 hover:border-platinum-dark/60 hover:shadow-lg shadow-sm"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3.5 py-3 sm:py-3.5 pl-3 sm:pl-4 pr-2 flex-1 min-w-0">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-obsidian-soft border border-hairline/80 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      {renderEntryIcon(route)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-semibold text-platinum-light truncate group-hover:text-white transition-colors">
                        <span>{info.from}</span>
                        {info.to && (
                          <>
                            <span className="text-silver-muted font-normal mx-1">↔</span>
                            <span>{info.to}</span>
                          </>
                        )}
                      </div>
                      <div className="text-[10px] sm:text-[11px] text-silver-muted flex items-center gap-2 mt-0.5">
                        {info.distanceKm ? (
                          <>
                            <span>
                              {tCommon("approx")} {info.distanceKm} km
                            </span>
                            <span>•</span>
                          </>
                        ) : route.description ? (
                          <>
                            <span className="truncate">{route.description}</span>
                            <span>•</span>
                          </>
                        ) : null}
                        <span className="text-platinum-mid/90 group-hover:text-platinum-light font-medium">
                          {t("directInquiry")} ➔
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="relative shrink-0 flex items-center justify-center pl-4 sm:pl-6 pr-3 sm:pr-5 py-3 sm:py-3.5 bg-silver-metallic text-obsidian font-extrabold text-xs sm:text-sm md:text-base tracking-tight shadow-md clip-diagonal transition-transform group-hover:brightness-105 min-w-[76px] sm:min-w-[90px] text-right">
                    <span>{route.price}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3.5 sm:p-4 rounded-xl bg-graphite/70 border border-hairline flex items-start gap-3 text-xs sm:text-sm text-silver-muted">
            <Info className="w-5 h-5 text-platinum-dark shrink-0 mt-0.5" strokeWidth={1.5} />
            <p className="leading-relaxed">{t("note")}</p>
          </div>
        </section>
      )}

      {/* 2. Kilometertarife (Synced live from Admin Pricing) */}
      {(kmShort || kmLong) && (
        <section className="space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-graphite border border-hairline flex items-center justify-center shrink-0">
              <Route className="w-4 h-4 text-platinum-light" strokeWidth={1.5} />
            </div>
            <h3 className="text-base sm:text-lg md:text-xl font-bold text-white">
              {t("kmSectionTitle")}
            </h3>
          </div>

          <div
            onClick={() => openBooking()}
            className="group relative rounded-2xl bg-graphite border border-hairline overflow-hidden cursor-pointer hover:border-[#DFBA73]/40 transition-all duration-300 hover:shadow-2xl shadow-sm"
          >
            <div className="flex items-stretch flex-col sm:flex-row">
              {kmShort && (
                <div className="relative flex-1 p-4 sm:p-5 flex items-center gap-3 sm:gap-4 border-b sm:border-b-0 sm:border-r border-hairline/60 overflow-hidden min-h-[96px] sm:min-h-[118px]">
                  <div className="absolute inset-0 pointer-events-none select-none">
                    <Image
                      src="/images/tariffs/col1-city-short.jpg"
                      alt="City and short trip luxury transfers"
                      fill
                      quality={90}
                      sizes="(max-width: 640px) 100vw, 400px"
                      className="object-cover object-right opacity-35 group-hover:opacity-45 transition-opacity duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r rtl:bg-gradient-to-l from-obsidian via-obsidian/80 to-obsidian/30" />
                  </div>

                  <div className="relative z-10 flex items-center gap-3 sm:gap-4 min-w-0">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-obsidian/80 backdrop-blur-md border border-[#DFBA73]/30 flex items-center justify-center shrink-0 shadow-md group-hover:border-[#DFBA73]/60 transition-colors">
                      <MapPin className="w-4 h-4 sm:w-5 sm:h-5 text-[#DFBA73]" strokeWidth={1.8} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-[11px] text-[#DFBA73] font-bold uppercase tracking-wider mb-0.5">
                        {kmShort.id === "km-short" &&
                        kmShort.service === DEFAULT_PRICE_MAP.get("km-short")?.service
                          ? t("kmTierShort")
                          : kmShort.service}
                      </div>
                      <div className="text-base sm:text-lg md:text-xl font-extrabold text-white tracking-tight leading-tight">
                        {kmShort.price}
                      </div>
                      <div className="text-[10px] sm:text-[11px] text-silver-muted mt-0.5 font-normal">
                        {kmShort.description || t("kmTierShortDesc")}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {kmLong && (
                <div className="relative flex-1 p-4 sm:p-5 flex items-center gap-3 sm:gap-4 overflow-hidden min-h-[96px] sm:min-h-[118px]">
                  <div className="absolute inset-0 pointer-events-none select-none">
                    <Image
                      src="/images/tariffs/col2-alpine-long.jpg"
                      alt="Alpine mountain highway transfers"
                      fill
                      quality={90}
                      sizes="(max-width: 640px) 100vw, 400px"
                      className="object-cover object-right opacity-35 group-hover:opacity-45 transition-opacity duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r rtl:bg-gradient-to-l from-obsidian via-obsidian/80 to-obsidian/30" />
                  </div>

                  <div className="relative z-10 flex items-center gap-3 sm:gap-4 min-w-0">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-obsidian/80 backdrop-blur-md border border-white/15 flex items-center justify-center shrink-0 shadow-md group-hover:border-[#DFBA73]/40 transition-colors">
                      <Route className="w-4 h-4 sm:w-5 sm:h-5 text-platinum-light" strokeWidth={1.8} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-[11px] text-platinum-light font-bold uppercase tracking-wider mb-0.5">
                        {kmLong.id === "km-long" &&
                        kmLong.service === DEFAULT_PRICE_MAP.get("km-long")?.service
                          ? t("kmTierLong")
                          : kmLong.service}
                      </div>
                      <div className="text-base sm:text-lg md:text-xl font-extrabold text-white tracking-tight leading-tight">
                        {kmLong.price}
                      </div>
                      <div className="text-[10px] sm:text-[11px] text-silver-muted mt-0.5 font-normal">
                        {kmLong.description || t("kmTierLongDesc")}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="relative hidden sm:flex flex-col items-center justify-center px-5 sm:px-7 md:px-9 border-l border-hairline/60 shrink-0 min-w-[130px] sm:min-w-[150px] overflow-hidden">
                <div className="absolute inset-0 pointer-events-none select-none">
                  <Image
                    src="/images/tariffs/col3-threshold-road.jpg"
                    alt="50 km distance threshold route"
                    fill
                    quality={90}
                    sizes="200px"
                    className="object-cover object-center opacity-30 group-hover:opacity-40 transition-opacity duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-obsidian/85 via-obsidian/70 to-obsidian/90" />
                </div>

                <div className="relative z-10 flex flex-col items-center">
                  <div className="text-[9.5px] sm:text-[10px] text-silver-muted font-semibold uppercase tracking-widest mb-1.5 drop-shadow-sm">
                    {t("kmThresholdLabel")}
                  </div>

                  <div className="w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full border-2 border-[#DFBA73]/80 bg-obsidian/90 backdrop-blur-md flex items-center justify-center shadow-[0_4px_16px_rgba(0,0,0,0.6)] group-hover:shadow-[0_0_24px_rgba(223,186,115,0.22)] transition-shadow">
                    <div className="text-center">
                      <span className="text-lg sm:text-xl font-black text-white leading-none">50</span>
                      <div className="text-[9px] sm:text-[10px] font-bold text-[#DFBA73] uppercase tracking-wider -mt-0.5">
                        km
                      </div>
                    </div>
                  </div>

                  <div className="text-[9px] sm:text-[10px] text-silver-muted/80 mt-1.5 text-center leading-tight">
                    {t("kmNote")}
                  </div>
                </div>
              </div>
            </div>

            <div className="relative flex sm:hidden items-center justify-between px-4 py-3 border-t border-hairline/60 bg-graphite-elevated/80 overflow-hidden">
              <div className="absolute inset-0 pointer-events-none select-none">
                <Image
                  src="/images/tariffs/col3-threshold-road.jpg"
                  alt="50 km distance threshold"
                  fill
                  quality={85}
                  sizes="100vw"
                  className="object-cover object-center opacity-20"
                />
                <div className="absolute inset-0 bg-obsidian/70" />
              </div>

              <div className="relative z-10 flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full border-2 border-[#DFBA73]/80 bg-obsidian/90 flex items-center justify-center shadow-md">
                  <div className="text-center">
                    <span className="text-xs font-black text-white leading-none">50</span>
                    <div className="text-[7.5px] font-bold text-[#DFBA73] uppercase -mt-0.5">km</div>
                  </div>
                </div>
                <span className="text-[10px] text-silver-muted">{t("kmNote")}</span>
              </div>
              <span className="relative z-10 text-[11px] font-bold text-[#DFBA73] flex items-center gap-1">
                {t("calculateTrip")} ➔
              </span>
            </div>

            <div className="hidden sm:flex items-center justify-end px-5 py-2.5 border-t border-hairline/40 bg-graphite-elevated/40 backdrop-blur-xs">
              <span className="text-[11px] sm:text-xs font-bold text-[#DFBA73] group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform flex items-center gap-1.5">
                {t("calculateTrip")} <span className="text-sm">➔</span>
              </span>
            </div>
          </div>
        </section>
      )}

      {/* 3. Official Municipal Taximeter Tariffs (Synced live from Admin Pricing) */}
      {taximeterRates.length > 0 && (
        <section className="space-y-4 pt-1">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-graphite border border-hairline flex items-center justify-center shrink-0">
              <Gauge className="w-4 h-4 text-[#DFBA73]" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg md:text-xl font-bold text-white tracking-tight">
                {t("taximeterSectionTitle")}
              </h3>
              <p className="text-xs sm:text-sm text-silver-muted">
                {t("taximeterSubtitle")}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
            {/* Card 1: Saalbach-Hinterglemm */}
            <div className="relative rounded-2xl sm:rounded-3xl bg-[#0F1318] border border-hairline/80 overflow-hidden shadow-xl flex flex-col justify-between hover:border-[#DFBA73]/40 transition-colors duration-300">
              <div className="relative min-h-[96px] sm:min-h-[104px] px-5 sm:px-7 py-4 sm:py-5 flex items-center justify-between overflow-hidden border-b border-[#DFBA73]/30">
                <div className="absolute right-0 rtl:right-auto rtl:left-0 top-0 bottom-0 w-3/5 sm:w-1/2 pointer-events-none select-none">
                  <Image
                    src="/images/tariffs/saalbach-clean-2x.jpg"
                    alt="Saalbach-Hinterglemm"
                    fill
                    quality={95}
                    sizes="(max-width: 1024px) 60vw, 400px"
                    className="object-cover object-right rtl:object-left"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r rtl:bg-gradient-to-l from-[#0F1318] via-[#0F1318]/75 to-transparent" />
                </div>

                <div className="relative z-10 flex items-center gap-3.5 sm:gap-4 min-w-0">
                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-obsidian/85 backdrop-blur-md border border-[#DFBA73]/40 flex items-center justify-center shrink-0 shadow-md">
                    <MapPin className="w-5 h-5 text-[#DFBA73]" strokeWidth={2} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg md:text-xl font-bold text-white tracking-tight drop-shadow-sm truncate">
                      {t("saalbachTitle")}
                    </h3>
                    <p className="text-xs sm:text-sm text-silver-muted drop-shadow-sm truncate">
                      {t("saalbachSubtitle")}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-5 sm:p-7 space-y-4 sm:space-y-5 flex-1 flex flex-col justify-between">
                {(getTaximeterItem("saalbach-base-day") || getTaximeterItem("saalbach-base-night")) && (
                  <div className="flex items-start gap-3.5">
                    <div className="w-6 h-6 rounded-full bg-[#DFBA73] text-obsidian font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                      1
                    </div>
                    <div className="flex-1 min-w-0 space-y-2.5">
                      <h4 className="text-sm sm:text-base font-bold text-white tracking-tight">
                        {t("baseFareTitle")}
                      </h4>
                      <div className="space-y-1.5">
                        {getTaximeterItem("saalbach-base-day") && (
                          <div className="flex items-baseline justify-between gap-3 text-xs sm:text-sm">
                            <div className="flex items-baseline gap-2 min-w-0">
                              <span className="text-[#DFBA73] font-bold shrink-0">•</span>
                              <span className="text-platinum-mid leading-relaxed">{t("baseFareDay")}</span>
                            </div>
                            <span className="font-extrabold text-white text-sm sm:text-base shrink-0 whitespace-nowrap">
                              {getTaximeterItem("saalbach-base-day")?.price}
                            </span>
                          </div>
                        )}
                        {getTaximeterItem("saalbach-base-night") && (
                          <div className="flex items-baseline justify-between gap-3 text-xs sm:text-sm">
                            <div className="flex items-baseline gap-2 min-w-0">
                              <span className="text-[#DFBA73] font-bold shrink-0">•</span>
                              <span className="text-platinum-mid leading-relaxed">{t("baseFareNight")}</span>
                            </div>
                            <span className="font-extrabold text-white text-sm sm:text-base shrink-0 whitespace-nowrap">
                              {getTaximeterItem("saalbach-base-night")?.price}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="mt-2.5 p-3 sm:p-3.5 rounded-xl bg-graphite-elevated/70 border border-hairline/70 flex items-start gap-3 text-xs text-silver-muted leading-relaxed">
                        <Info className="w-4 h-4 text-[#DFBA73]/80 shrink-0 mt-0.5" strokeWidth={1.75} />
                        <p className="leading-relaxed">
                          {getTaximeterItem("saalbach-base-day")?.description &&
                          getTaximeterItem("saalbach-base-day")?.description !==
                            DEFAULT_PRICE_MAP.get("saalbach-base-day")?.description
                            ? getTaximeterItem("saalbach-base-day")?.description
                            : t("saalbachBaseFareInfo")}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {getTaximeterItem("saalbach-dist-1") && (
                  <div className="flex items-start gap-3.5">
                    <div className="w-6 h-6 rounded-full bg-[#DFBA73] text-obsidian font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                      2
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-3">
                        <h4 className="text-sm sm:text-base font-bold text-white tracking-tight">
                          {t("saalbachDistanceFare1Title")}
                        </h4>
                        <span className="font-extrabold text-white text-sm sm:text-base shrink-0 whitespace-nowrap">
                          {getTaximeterItem("saalbach-dist-1")?.price}
                        </span>
                      </div>
                      <p className="text-xs sm:text-[13px] text-silver-muted leading-relaxed mt-1">
                        {getTaximeterItem("saalbach-dist-1")?.description &&
                        getTaximeterItem("saalbach-dist-1")?.description !==
                          DEFAULT_PRICE_MAP.get("saalbach-dist-1")?.description
                          ? getTaximeterItem("saalbach-dist-1")?.description
                          : t("saalbachDistanceFare1Desc")}
                      </p>
                    </div>
                  </div>
                )}

                {getTaximeterItem("saalbach-dist-2") && (
                  <div className="flex items-start gap-3.5">
                    <div className="w-6 h-6 rounded-full bg-[#DFBA73] text-obsidian font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                      3
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-3">
                        <h4 className="text-sm sm:text-base font-bold text-white tracking-tight">
                          {t("saalbachDistanceFare2Title")}
                        </h4>
                        <span className="font-extrabold text-white text-sm sm:text-base shrink-0 whitespace-nowrap">
                          {getTaximeterItem("saalbach-dist-2")?.price}
                        </span>
                      </div>
                      <p className="text-xs sm:text-[13px] text-silver-muted leading-relaxed mt-1">
                        {getTaximeterItem("saalbach-dist-2")?.description &&
                        getTaximeterItem("saalbach-dist-2")?.description !==
                          DEFAULT_PRICE_MAP.get("saalbach-dist-2")?.description
                          ? getTaximeterItem("saalbach-dist-2")?.description
                          : t("saalbachDistanceFare2Desc")}
                      </p>
                    </div>
                  </div>
                )}

                {getTaximeterItem("saalbach-time") && (
                  <div className="flex items-start gap-3.5">
                    <div className="w-6 h-6 rounded-full bg-[#DFBA73] text-obsidian font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                      4
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-3">
                        <h4 className="text-sm sm:text-base font-bold text-white tracking-tight">
                          {t("saalbachTimeFareTitle")}
                        </h4>
                        <span className="font-extrabold text-white text-sm sm:text-base shrink-0 whitespace-nowrap">
                          {getTaximeterItem("saalbach-time")?.price}
                        </span>
                      </div>
                      <p className="text-xs sm:text-[13px] text-silver-muted leading-relaxed mt-1">
                        {getTaximeterItem("saalbach-time")?.description &&
                        getTaximeterItem("saalbach-time")?.description !==
                          DEFAULT_PRICE_MAP.get("saalbach-time")?.description
                          ? getTaximeterItem("saalbach-time")?.description
                          : t("saalbachTimeFareDesc")}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Card 2: Zell am See/Kaprun */}
            <div className="relative rounded-2xl sm:rounded-3xl bg-[#0F1318] border border-hairline/80 overflow-hidden shadow-xl flex flex-col justify-between hover:border-[#DFBA73]/40 transition-colors duration-300">
              <div className="relative min-h-[96px] sm:min-h-[104px] px-5 sm:px-7 py-4 sm:py-5 flex items-center justify-between overflow-hidden border-b border-[#DFBA73]/30">
                <div className="absolute right-0 rtl:right-auto rtl:left-0 top-0 bottom-0 w-3/5 sm:w-1/2 pointer-events-none select-none">
                  <Image
                    src="/images/tariffs/zell-clean-2x.jpg"
                    alt="Zell am See/Kaprun"
                    fill
                    quality={95}
                    sizes="(max-width: 1024px) 60vw, 400px"
                    className="object-cover object-right rtl:object-left"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r rtl:bg-gradient-to-l from-[#0F1318] via-[#0F1318]/75 to-transparent" />
                </div>

                <div className="relative z-10 flex items-center gap-3.5 sm:gap-4 min-w-0">
                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-obsidian/85 backdrop-blur-md border border-[#DFBA73]/40 flex items-center justify-center shrink-0 shadow-md">
                    <MapPin className="w-5 h-5 text-[#DFBA73]" strokeWidth={2} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg md:text-xl font-bold text-white tracking-tight drop-shadow-sm truncate">
                      {t("zellTitle")}
                    </h3>
                    <p className="text-xs sm:text-sm text-silver-muted drop-shadow-sm truncate">
                      {t("zellSubtitle")}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-5 sm:p-7 space-y-4 sm:space-y-5 flex-1 flex flex-col justify-between">
                {(getTaximeterItem("zell-base-day") || getTaximeterItem("zell-base-night")) && (
                  <div className="flex items-start gap-3.5">
                    <div className="w-6 h-6 rounded-full bg-[#DFBA73] text-obsidian font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                      1
                    </div>
                    <div className="flex-1 min-w-0 space-y-2.5">
                      <h4 className="text-sm sm:text-base font-bold text-white tracking-tight">
                        {t("baseFareTitle")}
                      </h4>
                      <div className="space-y-1.5">
                        {getTaximeterItem("zell-base-day") && (
                          <div className="flex items-baseline justify-between gap-3 text-xs sm:text-sm">
                            <div className="flex items-baseline gap-2 min-w-0">
                              <span className="text-[#DFBA73] font-bold shrink-0">•</span>
                              <span className="text-platinum-mid leading-relaxed">{t("baseFareDay")}</span>
                            </div>
                            <span className="font-extrabold text-white text-sm sm:text-base shrink-0 whitespace-nowrap">
                              {getTaximeterItem("zell-base-day")?.price}
                            </span>
                          </div>
                        )}
                        {getTaximeterItem("zell-base-night") && (
                          <div className="flex items-baseline justify-between gap-3 text-xs sm:text-sm">
                            <div className="flex items-baseline gap-2 min-w-0">
                              <span className="text-[#DFBA73] font-bold shrink-0">•</span>
                              <span className="text-platinum-mid leading-relaxed">{t("baseFareNight")}</span>
                            </div>
                            <span className="font-extrabold text-white text-sm sm:text-base shrink-0 whitespace-nowrap">
                              {getTaximeterItem("zell-base-night")?.price}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="mt-2.5 p-3 sm:p-3.5 rounded-xl bg-graphite-elevated/70 border border-hairline/70 flex items-start gap-3 text-xs text-silver-muted leading-relaxed">
                        <Info className="w-4 h-4 text-[#DFBA73]/80 shrink-0 mt-0.5" strokeWidth={1.75} />
                        <p className="leading-relaxed">
                          {getTaximeterItem("zell-base-day")?.description &&
                          getTaximeterItem("zell-base-day")?.description !==
                            DEFAULT_PRICE_MAP.get("zell-base-day")?.description
                            ? getTaximeterItem("zell-base-day")?.description
                            : t("zellBaseFareInfo")}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {getTaximeterItem("zell-dist") && (
                  <div className="flex items-start gap-3.5">
                    <div className="w-6 h-6 rounded-full bg-[#DFBA73] text-obsidian font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                      2
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-3">
                        <h4 className="text-sm sm:text-base font-bold text-white tracking-tight">
                          {t("zellDistanceFareTitle")}
                        </h4>
                        <span className="font-extrabold text-white text-sm sm:text-base shrink-0 whitespace-nowrap">
                          {getTaximeterItem("zell-dist")?.price}
                        </span>
                      </div>
                      <p className="text-xs sm:text-[13px] text-silver-muted leading-relaxed mt-1">
                        {getTaximeterItem("zell-dist")?.description &&
                        getTaximeterItem("zell-dist")?.description !==
                          DEFAULT_PRICE_MAP.get("zell-dist")?.description
                          ? getTaximeterItem("zell-dist")?.description
                          : t("zellDistanceFareDesc")}
                      </p>
                    </div>
                  </div>
                )}

                {getTaximeterItem("zell-time") && (
                  <div className="flex items-start gap-3.5">
                    <div className="w-6 h-6 rounded-full bg-[#DFBA73] text-obsidian font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                      3
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-3">
                        <h4 className="text-sm sm:text-base font-bold text-white tracking-tight">
                          {t("zellTimeFareTitle")}
                        </h4>
                        <span className="font-extrabold text-white text-sm sm:text-base shrink-0 whitespace-nowrap">
                          {getTaximeterItem("zell-time")?.price}
                        </span>
                      </div>
                      <p className="text-xs sm:text-[13px] text-silver-muted leading-relaxed mt-1">
                        {getTaximeterItem("zell-time")?.description &&
                        getTaximeterItem("zell-time")?.description !==
                          DEFAULT_PRICE_MAP.get("zell-time")?.description
                          ? getTaximeterItem("zell-time")?.description
                          : t("zellTimeFareDesc")}
                      </p>
                    </div>
                  </div>
                )}

                {getTaximeterItem("zell-surcharge") && (
                  <div className="flex items-start gap-3.5">
                    <div className="w-6 h-6 rounded-full bg-[#DFBA73] text-obsidian font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                      4
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-3">
                        <h4 className="text-sm sm:text-base font-bold text-white tracking-tight">
                          {t("zellSurchargeTitle")}
                        </h4>
                        <span className="font-extrabold text-white text-sm sm:text-base shrink-0 whitespace-nowrap">
                          {getTaximeterItem("zell-surcharge")?.price}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Any custom taximeter tariffs added in Admin */}
          {extraTaximeterItems.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {extraTaximeterItems.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl bg-[#0F1318] border border-hairline/80 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{item.service}</p>
                    {item.description && (
                      <p className="text-xs text-silver-muted truncate mt-0.5">{item.description}</p>
                    )}
                  </div>
                  <span className="font-extrabold text-[#DFBA73] text-sm sm:text-base shrink-0">
                    {item.price}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Surcharges Section */}
          <div className="rounded-2xl sm:rounded-3xl bg-[#0F1318] border border-hairline/80 px-5 sm:px-7 md:px-8 py-4 sm:py-5 shadow-xl">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5 xl:gap-0">
              <div className="flex items-center gap-3.5 shrink-0 xl:pr-6">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-obsidian/85 border border-[#DFBA73]/30 flex items-center justify-center shrink-0 shadow-sm">
                  <Coins className="w-5 h-5 text-[#DFBA73]" strokeWidth={1.75} />
                </div>
                <div className="min-w-0">
                  <h4 className="text-base sm:text-lg font-bold text-white tracking-tight">
                    {t("surchargesTitle")}
                  </h4>
                  <p className="text-[11px] sm:text-xs text-silver-muted leading-tight">
                    {t("surchargesCondition")}
                  </p>
                </div>
              </div>

              <div className="hidden xl:block w-px h-12 bg-hairline/70 shrink-0 self-center" />

              <div className="flex flex-col sm:flex-row sm:items-center flex-1 justify-between gap-4 sm:gap-6 xl:px-6">
                <div className="flex items-start gap-3 min-w-0 sm:flex-1">
                  <Link2 className="w-4 h-4 text-[#DFBA73] shrink-0 mt-0.5 rotate-45" strokeWidth={2} />
                  <div className="min-w-0 text-xs sm:text-[13px] leading-snug">
                    <span className="text-platinum-mid font-medium block">
                      {t("surchargeChains")}
                    </span>
                    <span className="text-[#DFBA73] font-bold mt-0.5 block">
                      {t("surchargeChainsValue")}
                    </span>
                  </div>
                </div>

                <div className="hidden sm:block w-px h-10 bg-hairline/60 shrink-0 self-center" />

                <div className="flex items-start gap-3 min-w-0 sm:flex-1">
                  <Users className="w-4 h-4 text-[#DFBA73] shrink-0 mt-0.5" strokeWidth={2} />
                  <div className="min-w-0 text-xs sm:text-[13px] leading-snug">
                    <span className="text-platinum-mid font-medium block">
                      {t("surchargePassengers")}
                    </span>
                    <span className="text-[#DFBA73] font-bold mt-0.5 block">
                      {t("surchargePassengersValue")}
                    </span>
                  </div>
                </div>

                <div className="hidden sm:block w-px h-10 bg-hairline/60 shrink-0 self-center" />

                <div className="flex items-start gap-3 min-w-0 sm:flex-none">
                  <Mountain className="w-4 h-4 text-[#DFBA73] shrink-0 mt-0.5" strokeWidth={2} />
                  <div className="min-w-0 text-xs sm:text-[13px] leading-snug">
                    <span className="text-platinum-mid font-medium block whitespace-nowrap">
                      {t("surchargeMountain")}
                    </span>
                  </div>
                </div>
              </div>

              <div className="hidden xl:block w-px h-12 bg-hairline/70 shrink-0 self-center" />

              <div className="shrink-0 flex items-center justify-end xl:pl-6 pt-2 xl:pt-0">
                <button
                  type="button"
                  onClick={() => openBooking()}
                  className="w-full sm:w-auto px-6 py-2.5 sm:py-3 rounded-full bg-obsidian-soft hover:bg-obsidian border border-[#DFBA73]/50 hover:border-[#DFBA73] text-white hover:text-[#DFBA73] font-bold text-xs sm:text-sm tracking-wide transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer group whitespace-nowrap"
                >
                  <span>{t("bookYourRide")}</span>
                  <ArrowRight className="w-4 h-4 text-[#DFBA73] group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform rtl:rotate-180" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Keep reference to prices count for subtle empty-state safety if all tariffs removed */}
      {prices.filter((p) => p.status === "Active" && p.category !== "service" && p.category !== "airport_route").length === 0 && (
        <div className="p-8 rounded-2xl bg-graphite border border-hairline text-center text-xs sm:text-sm text-silver-muted">
          {t("note")}
        </div>
      )}
    </div>
  );
}
