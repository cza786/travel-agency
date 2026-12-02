"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import {
  Upload,
  Check,
  X,
  Image as ImageIcon,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { AdminBrandLogo } from "@/components/admin/AdminBrandLogo";
import {
  DEFAULT_SITE_SETTINGS,
  getLiveSiteSettings,
  updateLiveSiteSettings,
  type SiteSettings,
} from "@/lib/settings";

interface TeamMemberSummary {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
}

export default function AdminSettingsPage() {
  const [activeTab, setActiveTab] = useState<
    "general" | "branding" | "permissions" | "notifications"
  >("general");

  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [tableAvailable, setTableAvailable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [currentAdmin, setCurrentAdmin] = useState<{
    name: string;
    email: string;
    role: string;
  } | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamMemberSummary[]>([]);

  // Logo modal state
  const [logoModalOpen, setLogoModalOpen] = useState(false);
  const [tempLogoUrl, setTempLogoUrl] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadSettings = useCallback(async () => {
    try {
      const [settingsApiRes, usersRes] = await Promise.all([
        fetch("/api/settings", { cache: "no-store" }),
        fetch("/api/admin/users", { cache: "no-store" }).catch(() => null),
      ]);
      if (settingsApiRes.ok) {
        const sData = (await settingsApiRes.json()) as {
          settings?: SiteSettings;
          tableAvailable?: boolean;
        };
        if (sData.settings) setSettings(sData.settings);
        setTableAvailable(sData.tableAvailable !== false);
      } else {
        const loadedSettings = await getLiveSiteSettings();
        setSettings(loadedSettings);
      }
      if (usersRes && usersRes.ok) {
        const usersData = (await usersRes.json()) as {
          members?: TeamMemberSummary[];
          currentAdmin?: { name: string; email: string; role: string };
        };
        if (usersData.currentAdmin) setCurrentAdmin(usersData.currentAdmin);
        if (usersData.members) setTeamMembers(usersData.members);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadSettings();
    }, 0);
    return () => clearTimeout(t);
  }, [loadSettings]);

  const persistSettings = async (
    next: SiteSettings,
    successText: string
  ): Promise<{ ok: boolean; error?: string }> => {
    setSaving(true);
    setErrorMsg(null);
    const res = await updateLiveSiteSettings(next);
    setSaving(false);

    if (!res.success) {
      const msg = res.error || "Failed to persist settings.";
      setErrorMsg(msg);
      return { ok: false, error: msg };
    }

    if (res.settings) setSettings(res.settings);
    setSaveSuccess(successText);
    setTimeout(() => setSaveSuccess(null), 3500);
    return { ok: true };
  };

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistSettings(
      settings,
      "Settings updated and synced live to customer website!"
    );
  };

  const handleToggleNotification = async (
    key: "whatsappNotifications" | "emailNotifications",
    value: boolean
  ) => {
    const next = { ...settings, [key]: value };
    setSettings(next);
    await persistSettings(next, "Notification preferences updated.");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setLogoError(null);

    if (file.size > 5 * 1024 * 1024) {
      setLogoError("Logo file must be smaller than 5 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      setLogoError("Could not read the selected image file.");
    };

    if (file.type === "image/svg+xml") {
      if (file.size > 512 * 1024) {
        setLogoError("SVG logo must be smaller than 512 KB.");
        return;
      }
      reader.onload = (event) => {
        if (typeof event.target?.result === "string") {
          setTempLogoUrl(event.target.result);
        }
      };
      reader.readAsDataURL(file);
      return;
    }

    reader.onload = (event) => {
      const rawDataUrl = event.target?.result;
      if (typeof rawDataUrl !== "string") return;

      const img = new window.Image();
      img.onload = () => {
        const maxW = 600;
        const maxH = 240;
        let targetW = img.naturalWidth || maxW;
        let targetH = img.naturalHeight || maxH;

        if (targetW > maxW || targetH > maxH) {
          const ratio = Math.min(maxW / targetW, maxH / targetH);
          targetW = Math.max(1, Math.round(targetW * ratio));
          targetH = Math.max(1, Math.round(targetH * ratio));
        }

        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          setTempLogoUrl(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressed = canvas.toDataURL("image/png");
        setTempLogoUrl(compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
      };
      img.onerror = () => {
        setLogoError("Invalid or unsupported image file.");
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleApplyLogo = async () => {
    setLogoError(null);
    const next = { ...settings, logoUrl: tempLogoUrl || null };
    const result = await persistSettings(
      next,
      "Brand logo updated and synced across Admin & Customer website!"
    );
    if (result.ok) {
      setLogoModalOpen(false);
    } else {
      setLogoError(result.error || "Failed to save logo. Please try again.");
    }
  };

  return (
    <div className="space-y-7">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Settings
          </h1>
          <p className="text-xs sm:text-sm text-[#9CA3AF] mt-1">
            Configure website contact details, branding, and dispatch notifications
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void loadSettings();
          }}
          className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#131926] border border-[#212B3D] text-xs font-semibold text-gray-200 hover:text-white hover:bg-[#1A2233] transition-colors self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#DFBA73]" : ""}`} />
          <span>Sync</span>
        </button>
      </div>

      {/* Settings Navigation Tabs */}
      <div className="flex items-center gap-6 border-b border-[#1A2230] text-xs sm:text-sm select-none overflow-x-auto">
        {(
          [
            { id: "general", label: "General" },
            { id: "branding", label: "Logo & Branding" },
            { id: "permissions", label: "Permissions" },
            { id: "notifications", label: "Notifications" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`pb-3 font-semibold transition-all relative whitespace-nowrap cursor-pointer ${
              activeTab === tab.id
                ? "text-[#DFBA73]"
                : "text-gray-400 hover:text-white"
            }`}
          >
            {tab.label}
            {activeTab === tab.id && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#DFBA73]" />
            )}
          </button>
        ))}
      </div>

      {saveSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-800/60 text-emerald-200 text-xs flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-800/60 text-red-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!tableAvailable && (
        <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-800/50 text-amber-200 text-xs">
          Database table <code className="font-mono">public.site_settings</code> is not initialized in Supabase yet. Run{" "}
          <code className="font-mono">supabase/schema.sql</code> in your Supabase SQL Editor so setting updates persist.
        </div>
      )}

      {/* Tab: General Settings */}
      {activeTab === "general" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Box: General Settings Form (7 cols) */}
          <div className="lg:col-span-7 bg-[#0D121B] border border-[#1C2433] rounded-2xl p-6 sm:p-7 shadow-xl">
            <h2 className="text-base font-bold text-white mb-6">
              General & Contact Settings
            </h2>

            <form onSubmit={handleSaveGeneral} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Company Name
                </label>
                <input
                  type="text"
                  required
                  value={settings.companyName}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, companyName: e.target.value }))
                  }
                  className="w-full bg-[#111723] border border-[#212B3D] focus:border-[#DFBA73] rounded-xl px-4 py-2.5 text-xs sm:text-sm text-white placeholder-gray-500 outline-none transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Support / Dispatch Email
                  </label>
                  <input
                    type="email"
                    required
                    value={settings.supportEmail}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, supportEmail: e.target.value }))
                    }
                    className="w-full bg-[#111723] border border-[#212B3D] focus:border-[#DFBA73] rounded-xl px-4 py-2.5 text-xs sm:text-sm text-white placeholder-gray-500 outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Phone Number (24/7)
                  </label>
                  <input
                    type="text"
                    required
                    value={settings.phoneNumber}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, phoneNumber: e.target.value }))
                    }
                    className="w-full bg-[#111723] border border-[#212B3D] focus:border-[#DFBA73] rounded-xl px-4 py-2.5 text-xs sm:text-sm text-white placeholder-gray-500 outline-none transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    WhatsApp Dispatch Number
                  </label>
                  <input
                    type="text"
                    required
                    value={settings.whatsappNumber}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, whatsappNumber: e.target.value }))
                    }
                    placeholder="436602276300"
                    className="w-full bg-[#111723] border border-[#212B3D] focus:border-[#DFBA73] rounded-xl px-4 py-2.5 text-xs sm:text-sm text-white placeholder-gray-500 outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Service Region / Location
                  </label>
                  <input
                    type="text"
                    required
                    value={settings.location}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, location: e.target.value }))
                    }
                    className="w-full bg-[#111723] border border-[#212B3D] focus:border-[#DFBA73] rounded-xl px-4 py-2.5 text-xs sm:text-sm text-white placeholder-gray-500 outline-none transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Opening Hours
                  </label>
                  <input
                    type="text"
                    required
                    value={settings.openingHours}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, openingHours: e.target.value }))
                    }
                    className="w-full bg-[#111723] border border-[#212B3D] focus:border-[#DFBA73] rounded-xl px-4 py-2.5 text-xs sm:text-sm text-white placeholder-gray-500 outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Language Default
                  </label>
                  <select
                    value={settings.defaultLocale}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        defaultLocale: e.target.value as SiteSettings["defaultLocale"],
                      }))
                    }
                    className="w-full bg-[#111723] border border-[#212B3D] focus:border-[#DFBA73] rounded-xl px-4 py-2.5 text-xs sm:text-sm text-white outline-none cursor-pointer"
                  >
                    <option value="de">German (Deutsch)</option>
                    <option value="en">English</option>
                    <option value="ar">Arabic (العربية)</option>
                  </select>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="cursor-pointer px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#DFBA73] via-[#D5AC5E] to-[#B88E3E] text-[#0A0D14] font-bold text-xs sm:text-sm shadow-md hover:brightness-105 active:scale-[0.99] transition-all disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save & Sync Changes"}
                </button>
              </div>
            </form>
          </div>

          {/* Right Box: Logo Settings (5 cols) */}
          <div className="lg:col-span-5 bg-[#0D121B] border border-[#1C2433] rounded-2xl p-6 sm:p-7 shadow-xl">
            <h2 className="text-base font-bold text-white mb-6">Logo Settings</h2>

            <div className="w-full h-44 rounded-xl bg-[#090C12] border border-[#1C2433] flex items-center justify-center p-6 mb-4 relative overflow-hidden">
              {settings.logoUrl ? (
                <div className="relative w-48 h-20">
                  <Image
                    key={settings.logoUrl}
                    src={settings.logoUrl}
                    alt="Custom Logo"
                    fill
                    className="object-contain"
                    unoptimized
                  />
                </div>
              ) : (
                <AdminBrandLogo size="lg" />
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setTempLogoUrl(settings.logoUrl);
                setLogoError(null);
                setLogoModalOpen(true);
              }}
              className="w-full cursor-pointer py-2.5 rounded-xl bg-[#141B26] border border-[#222C3E] text-xs font-semibold text-gray-200 hover:text-white hover:bg-[#1A2333] transition-colors"
            >
              Change Logo
            </button>

            <p className="text-[11px] text-gray-500 text-center mt-2">
              Recommended size: 200x80px · Syncs to Navbar, Footer & Admin
            </p>
          </div>
        </div>
      )}

      {/* Tab: Logo & Branding */}
      {activeTab === "branding" && (
        <div className="bg-[#0D121B] border border-[#1C2433] rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-white">Brand Colors & Assets</h2>
          <p className="text-xs text-gray-400">
            {settings.companyName} executive gold and obsidian metallic palette.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-[#080A0C] border border-[#222C3E] text-center">
              <div className="w-8 h-8 rounded-full bg-[#080A0C] border border-white/20 mx-auto mb-2" />
              <p className="text-xs font-bold text-white">Obsidian Black</p>
              <p className="text-[10px] text-gray-400">#080A0C</p>
            </div>
            <div className="p-4 rounded-xl bg-[#080A0C] border border-[#222C3E] text-center">
              <div className="w-8 h-8 rounded-full bg-[#DFBA73] mx-auto mb-2" />
              <p className="text-xs font-bold text-white">Champagne Gold</p>
              <p className="text-[10px] text-gray-400">#DFBA73</p>
            </div>
            <div className="p-4 rounded-xl bg-[#080A0C] border border-[#222C3E] text-center">
              <div className="w-8 h-8 rounded-full bg-[#14171C] border border-white/20 mx-auto mb-2" />
              <p className="text-xs font-bold text-white">Graphite Soft</p>
              <p className="text-[10px] text-gray-400">#14171C</p>
            </div>
            <div className="p-4 rounded-xl bg-[#080A0C] border border-[#222C3E] text-center">
              <div className="w-8 h-8 rounded-full bg-[#FFFFFF] mx-auto mb-2" />
              <p className="text-xs font-bold text-white">Pure Platinum</p>
              <p className="text-[10px] text-gray-400">#FFFFFF</p>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Permissions */}
      {activeTab === "permissions" && (
        <div className="bg-[#0D121B] border border-[#1C2433] rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-white">Administrator Permissions</h2>
          <p className="text-xs text-gray-400">
            Active administrator session and persisted team roles.
          </p>

          {currentAdmin && (
            <div className="p-4 rounded-xl bg-[#111723] border border-[#DFBA73]/40 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-white">
                  {currentAdmin.name} (Signed-in Session)
                </p>
                <p className="text-[11px] text-gray-400">{currentAdmin.email}</p>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#0D2818] text-[#34D399] border border-[#059669]/30 capitalize">
                {currentAdmin.role}
              </span>
            </div>
          )}

          {teamMembers.map((member) => (
            <div
              key={member.id}
              className="p-4 rounded-xl bg-[#111723] border border-[#212B3D] flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-bold text-white">{member.name}</p>
                <p className="text-[11px] text-gray-400">{member.email}</p>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#182335] text-[#DFBA73] border border-[#DFBA73]/30">
                {member.role}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Tab: Notifications */}
      {activeTab === "notifications" && (
        <div className="bg-[#0D121B] border border-[#1C2433] rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-white">Alert Preferences</h2>
          <p className="text-xs text-gray-400">
            Configure how bookings, car rentals, and contact inquiries are dispatched.
          </p>
          <div className="space-y-3">
            <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#111723] border border-[#212B3D] cursor-pointer">
              <div>
                <p className="text-xs font-bold text-white">WhatsApp Instant Dispatch</p>
                <p className="text-[11px] text-gray-400">
                  Send automatic WhatsApp notifications to +{settings.whatsappNumber}
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.whatsappNotifications}
                onChange={(e) =>
                  handleToggleNotification("whatsappNotifications", e.target.checked)
                }
                className="accent-[#DFBA73] w-4 h-4 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#111723] border border-[#212B3D] cursor-pointer">
              <div>
                <p className="text-xs font-bold text-white">Resend Email Alerts</p>
                <p className="text-[11px] text-gray-400">
                  Dispatch inquiry copies to {settings.supportEmail}
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.emailNotifications}
                onChange={(e) =>
                  handleToggleNotification("emailNotifications", e.target.checked)
                }
                className="accent-[#DFBA73] w-4 h-4 cursor-pointer"
              />
            </label>
          </div>
        </div>
      )}

      {/* Change Logo Modal Dialog */}
      {logoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-[#0F141E] border border-[#222C3E] rounded-2xl shadow-2xl p-6 relative">
            <button
              onClick={() => setLogoModalOpen(false)}
              className="absolute top-5 right-5 text-gray-400 hover:text-white p-1 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-xl bg-[#241B0E] border border-[#DFBA73]/30 flex items-center justify-center">
                <ImageIcon className="w-5 h-5 text-[#DFBA73]" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Update Brand Logo</h3>
                <p className="text-xs text-gray-400">
                  Upload a custom brand image
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {logoError && (
                <div className="p-3 rounded-xl bg-red-950/50 border border-red-800/60 text-red-200 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{logoError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Live Preview
                </label>
                <div className="w-full h-32 rounded-xl bg-[#090C12] border border-[#222C3E] flex items-center justify-center p-4 relative overflow-hidden">
                  {tempLogoUrl ? (
                    <div className="relative w-48 h-16">
                      <Image
                        key={tempLogoUrl}
                        src={tempLogoUrl}
                        alt="Preview"
                        fill
                        className="object-contain"
                        unoptimized
                      />
                    </div>
                  ) : (
                    <AdminBrandLogo size="lg" />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Upload Logo File (PNG, SVG, or JPG)
                </label>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/png, image/svg+xml, image/jpeg, image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full border-2 border-dashed border-[#263246] hover:border-[#DFBA73] rounded-xl p-5 flex flex-col items-center justify-center gap-2 text-center bg-[#111724]/60 hover:bg-[#141B28] transition-all cursor-pointer group"
                >
                  <Upload className="w-6 h-6 text-gray-400 group-hover:text-[#DFBA73] transition-colors" />
                  <span className="text-xs font-semibold text-gray-200">
                    Click to browse image file
                  </span>
                  <span className="text-[11px] text-gray-500">
                    Recommended resolution: 200 x 80px · Transparent PNG or SVG preferred
                  </span>
                </button>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#1C2433]">
                <button
                  type="button"
                  onClick={() => setLogoModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-gray-300 hover:text-white hover:bg-[#182133] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleApplyLogo}
                  className="cursor-pointer px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#DFBA73] via-[#D5AC5E] to-[#B88E3E] text-[#0A0D14] font-bold text-xs shadow-md hover:brightness-105 active:scale-[0.99] transition-all disabled:opacity-60"
                >
                  {saving ? "Applying..." : "Apply & Sync Logo"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
