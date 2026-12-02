"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import {
  ShieldCheck,
  SlidersHorizontal,
  X,
  Lock,
  MapPin,
  BarChart3,
  Check,
} from "lucide-react";

export interface CookieConsentState {
  necessary: true;
  externalMedia: boolean;
  analytics: boolean;
  version: number;
  updatedAt: number;
}

const CONSENT_STORAGE_KEY = "fcd_cookie_consent";
const CONSENT_VERSION = 1;
const CONSENT_MAX_AGE_SECONDS = 180 * 24 * 60 * 60; // 180 days (Austrian DSB best practice)

const DEFAULT_CONSENT: CookieConsentState = {
  necessary: true,
  externalMedia: false,
  analytics: false,
  version: CONSENT_VERSION,
  updatedAt: 0,
};

interface CookieConsentContextValue {
  consent: CookieConsentState;
  hasDecided: boolean;
  isHydrated: boolean;
  isModalOpen: boolean;
  openPreferences: () => void;
  closePreferences: () => void;
  acceptAll: () => void;
  rejectAll: () => void;
  savePreferences: (prefs: { externalMedia: boolean; analytics: boolean }) => void;
  grantExternalMedia: () => void;
}

const CookieConsentContext = createContext<CookieConsentContextValue>({
  consent: DEFAULT_CONSENT,
  hasDecided: false,
  isHydrated: false,
  isModalOpen: false,
  openPreferences: () => {},
  closePreferences: () => {},
  acceptAll: () => {},
  rejectAll: () => {},
  savePreferences: () => {},
  grantExternalMedia: () => {},
});

export function useCookieConsent() {
  return useContext(CookieConsentContext);
}

const consentListeners = new Set<() => void>();
let cachedRawSnapshot: string | null | undefined;
let cachedParsedConsent: CookieConsentState | null = null;

function readRawConsentString(): string | null {
  if (typeof window === "undefined") return null;

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
  } catch {
    raw = null;
  }

  if (!raw && typeof document !== "undefined") {
    const match = document.cookie
      .split("; ")
      .find((row) => row.startsWith(`${CONSENT_STORAGE_KEY}=`));
    if (match) {
      raw = decodeURIComponent(match.split("=").slice(1).join("="));
    }
  }

  return raw;
}

function getClientConsentSnapshot(): CookieConsentState | null {
  const raw = readRawConsentString();
  if (raw === cachedRawSnapshot) {
    return cachedParsedConsent;
  }

  cachedRawSnapshot = raw;
  if (!raw) {
    cachedParsedConsent = null;
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
    if (
      parsed.version !== CONSENT_VERSION ||
      typeof parsed.updatedAt !== "number"
    ) {
      cachedParsedConsent = null;
      return null;
    }
    const maxAgeMs = CONSENT_MAX_AGE_SECONDS * 1000;
    if (Date.now() - parsed.updatedAt > maxAgeMs) {
      cachedParsedConsent = null;
      return null;
    }
    cachedParsedConsent = {
      necessary: true,
      externalMedia: Boolean(parsed.externalMedia),
      analytics: Boolean(parsed.analytics),
      version: CONSENT_VERSION,
      updatedAt: parsed.updatedAt,
    };
    return cachedParsedConsent;
  } catch {
    cachedParsedConsent = null;
    return null;
  }
}

function subscribeToConsent(callback: () => void): () => void {
  consentListeners.add(callback);
  if (typeof window !== "undefined") {
    window.addEventListener("storage", callback);
  }
  return () => {
    consentListeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", callback);
    }
  };
}

function subscribeNoop(): () => void {
  return () => {};
}

function persistConsent(state: CookieConsentState) {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(state);
  cachedRawSnapshot = serialized;
  cachedParsedConsent = state;

  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, serialized);
  } catch {
    // ignore storage quota errors
  }

  if (typeof document !== "undefined") {
    const secureFlag =
      window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${CONSENT_STORAGE_KEY}=${encodeURIComponent(
      serialized
    )}; Path=/; Max-Age=${CONSENT_MAX_AGE_SECONDS}; SameSite=Lax${secureFlag}`;
  }

  consentListeners.forEach((listener) => listener());
}

export function CookieConsentProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const isHydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
  const storedConsent = useSyncExternalStore(
    subscribeToConsent,
    getClientConsentSnapshot,
    () => null
  );

  const consent = storedConsent ?? DEFAULT_CONSENT;
  const hasDecided = storedConsent !== null;
  const [isModalOpen, setIsModalOpen] = useState(false);

  const updateConsent = useCallback(
    (externalMedia: boolean, analytics: boolean) => {
      const next: CookieConsentState = {
        necessary: true,
        externalMedia,
        analytics,
        version: CONSENT_VERSION,
        updatedAt: Date.now(),
      };
      setIsModalOpen(false);
      persistConsent(next);
    },
    []
  );

  const acceptAll = useCallback(() => {
    updateConsent(true, true);
  }, [updateConsent]);

  const rejectAll = useCallback(() => {
    updateConsent(false, false);
  }, [updateConsent]);

  const savePreferences = useCallback(
    (prefs: { externalMedia: boolean; analytics: boolean }) => {
      updateConsent(prefs.externalMedia, prefs.analytics);
    },
    [updateConsent]
  );

  const grantExternalMedia = useCallback(() => {
    updateConsent(true, consent.analytics);
  }, [consent.analytics, updateConsent]);

  const openPreferences = useCallback(() => setIsModalOpen(true), []);
  const closePreferences = useCallback(() => setIsModalOpen(false), []);

  return (
    <CookieConsentContext.Provider
      value={{
        consent,
        hasDecided,
        isHydrated,
        isModalOpen,
        openPreferences,
        closePreferences,
        acceptAll,
        rejectAll,
        savePreferences,
        grantExternalMedia,
      }}
    >
      {children}
      <CookieBannerAndModal />
    </CookieConsentContext.Provider>
  );
}

function CookieBannerAndModal() {
  const t = useTranslations("cookieBanner");
  const {
    consent,
    hasDecided,
    isHydrated,
    isModalOpen,
    openPreferences,
    closePreferences,
    acceptAll,
    rejectAll,
    savePreferences,
  } = useCookieConsent();

  if (!isHydrated) return null;

  return (
    <>
      {/* GDPR / TKG 2021 Compliant Cookie Banner (shown until user decides) */}
      {!hasDecided && !isModalOpen && (
        <aside
          role="region"
          aria-label={t("title")}
          className="fixed bottom-3 inset-x-3 sm:bottom-5 sm:inset-x-5 z-50 pointer-events-none safe-area-bottom"
        >
          <div className="max-w-5xl mx-auto pointer-events-auto rounded-2xl bg-[#0D1014]/95 backdrop-blur-xl border border-[#DFBA73]/35 shadow-[0_14px_48px_rgba(0,0,0,0.85)] p-4 sm:p-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#DFBA73]/15 border border-[#DFBA73]/35 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4 text-[#DFBA73]" strokeWidth={1.75} />
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                    {t("title")}
                  </h2>
                </div>
                <p className="text-xs sm:text-[13px] text-silver-muted leading-relaxed">
                  {t("description")}
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] sm:text-xs text-platinum-dark pt-0.5">
                  <Link
                    href="/privacy"
                    className="underline underline-offset-4 hover:text-[#DFBA73] transition-colors"
                  >
                    {t("privacyLink")}
                  </Link>
                  <span className="text-hairline">|</span>
                  <Link
                    href="/impressum"
                    className="underline underline-offset-4 hover:text-[#DFBA73] transition-colors"
                  >
                    {t("imprintLink")}
                  </Link>
                </div>
              </div>

              {/* Equal-prominence action buttons (no dark patterns) */}
              <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={openPreferences}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-obsidian border border-hairline hover:border-platinum-dark text-platinum-mid hover:text-white text-xs font-semibold transition-all cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{t("customize")}</span>
                </button>
                <button
                  type="button"
                  onClick={rejectAll}
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-graphite-elevated hover:bg-white/15 border border-white/20 text-white text-xs font-semibold transition-all cursor-pointer"
                >
                  {t("rejectAll")}
                </button>
                <button
                  type="button"
                  onClick={acceptAll}
                  className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#DFBA73] via-[#E8CD90] to-[#DFBA73] hover:brightness-105 active:scale-[0.99] text-obsidian text-xs font-bold shadow-lg transition-all cursor-pointer"
                >
                  {t("acceptAll")}
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Granular Cookie Preferences Modal */}
      {isModalOpen && (
        <CookiePreferencesModal
          initialExternalMedia={consent.externalMedia}
          initialAnalytics={consent.analytics}
          onClose={closePreferences}
          onRejectAll={rejectAll}
          onAcceptAll={acceptAll}
          onSave={savePreferences}
        />
      )}
    </>
  );
}

function CookiePreferencesModal({
  initialExternalMedia,
  initialAnalytics,
  onClose,
  onRejectAll,
  onAcceptAll,
  onSave,
}: {
  initialExternalMedia: boolean;
  initialAnalytics: boolean;
  onClose: () => void;
  onRejectAll: () => void;
  onAcceptAll: () => void;
  onSave: (prefs: { externalMedia: boolean; analytics: boolean }) => void;
}) {
  const t = useTranslations("cookieBanner");
  const [draftExternalMedia, setDraftExternalMedia] = useState(initialExternalMedia);
  const [draftAnalytics, setDraftAnalytics] = useState(initialAnalytics);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cookie-modal-title"
    >
      <div
        className="fixed inset-0 bg-black/85 backdrop-blur-md transition-opacity"
        onClick={onClose}
      />

      <div className="relative w-full max-w-2xl bg-[#0D1014] border border-hairline rounded-2xl sm:rounded-3xl shadow-2xl p-5 sm:p-7 z-10 my-auto max-h-[90vh] overflow-y-auto space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-hairline/70 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#DFBA73]/15 border border-[#DFBA73]/35 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldCheck className="w-5 h-5 text-[#DFBA73]" strokeWidth={1.75} />
            </div>
            <div>
              <h2
                id="cookie-modal-title"
                className="text-base sm:text-lg font-bold text-white tracking-tight"
              >
                {t("modalTitle")}
              </h2>
              <p className="text-xs text-silver-muted leading-relaxed mt-1">
                {t("modalSubtitle")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="p-2 rounded-lg text-silver-muted hover:text-white hover:bg-graphite transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </div>

        {/* Category Toggles */}
        <div className="space-y-3.5">
          {/* 1. Necessary */}
          <div className="p-4 rounded-xl bg-graphite/70 border border-hairline space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Lock className="w-4 h-4 text-[#DFBA73] shrink-0" strokeWidth={1.75} />
                <span className="text-xs sm:text-sm font-bold text-white">
                  {t("categories.necessaryTitle")}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold shrink-0">
                <Check className="w-3 h-3" strokeWidth={2.2} />
                {t("alwaysActive")}
              </span>
            </div>
            <p className="text-xs text-silver-muted leading-relaxed">
              {t("categories.necessaryDesc")}
            </p>
          </div>

          {/* 2. External Media (Google Maps) */}
          <div className="p-4 rounded-xl bg-graphite/70 border border-hairline space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-[#DFBA73] shrink-0" strokeWidth={1.75} />
                <span className="text-xs sm:text-sm font-bold text-white">
                  {t("categories.externalMediaTitle")}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draftExternalMedia}
                aria-label={t("categories.externalMediaTitle")}
                onClick={() => setDraftExternalMedia((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  draftExternalMedia
                    ? "bg-[#DFBA73] border-[#DFBA73]"
                    : "bg-obsidian border-hairline"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full shadow-sm transition-transform ${
                    draftExternalMedia
                      ? "translate-x-5 rtl:-translate-x-5 bg-obsidian"
                      : "translate-x-1 rtl:-translate-x-1 bg-white"
                  }`}
                />
              </button>
            </div>
            <p className="text-xs text-silver-muted leading-relaxed">
              {t("categories.externalMediaDesc")}
            </p>
          </div>

          {/* 3. Analytics (Vercel Speed Insights) */}
          <div className="p-4 rounded-xl bg-graphite/70 border border-hairline space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <BarChart3 className="w-4 h-4 text-[#DFBA73] shrink-0" strokeWidth={1.75} />
                <span className="text-xs sm:text-sm font-bold text-white">
                  {t("categories.analyticsTitle")}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draftAnalytics}
                aria-label={t("categories.analyticsTitle")}
                onClick={() => setDraftAnalytics((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  draftAnalytics
                    ? "bg-[#DFBA73] border-[#DFBA73]"
                    : "bg-obsidian border-hairline"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full shadow-sm transition-transform ${
                    draftAnalytics
                      ? "translate-x-5 rtl:-translate-x-5 bg-obsidian"
                      : "translate-x-1 rtl:-translate-x-1 bg-white"
                  }`}
                />
              </button>
            </div>
            <p className="text-xs text-silver-muted leading-relaxed">
              {t("categories.analyticsDesc")}
            </p>
          </div>
        </div>

        {/* Footer links & Actions */}
        <div className="pt-3 border-t border-hairline/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-silver-muted">
            <Link
              href="/privacy"
              onClick={onClose}
              className="hover:text-[#DFBA73] underline underline-offset-4 transition-colors"
            >
              {t("privacyLink")}
            </Link>
            <span className="text-hairline">|</span>
            <Link
              href="/impressum"
              onClick={onClose}
              className="hover:text-[#DFBA73] underline underline-offset-4 transition-colors"
            >
              {t("imprintLink")}
            </Link>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              onClick={onRejectAll}
              className="px-4 py-2.5 rounded-xl bg-graphite-elevated hover:bg-white/15 border border-white/20 text-white text-xs font-semibold transition-all cursor-pointer"
            >
              {t("rejectAll")}
            </button>
            <button
              type="button"
              onClick={() =>
                onSave({
                  externalMedia: draftExternalMedia,
                  analytics: draftAnalytics,
                })
              }
              className="px-4 py-2.5 rounded-xl bg-obsidian hover:bg-graphite border border-[#DFBA73]/60 text-[#DFBA73] text-xs font-bold transition-all cursor-pointer"
            >
              {t("savePreferences")}
            </button>
            <button
              type="button"
              onClick={onAcceptAll}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#DFBA73] via-[#E8CD90] to-[#DFBA73] hover:brightness-105 text-obsidian text-xs font-bold shadow-lg transition-all cursor-pointer"
            >
              {t("acceptAll")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
