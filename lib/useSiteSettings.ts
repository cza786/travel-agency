"use client";

import { useState, useEffect } from "react";
import {
  DEFAULT_SITE_SETTINGS,
  getLiveSiteSettings,
  SETTINGS_SYNC_EVENT,
  type SiteSettings,
} from "./settings";

export function useSiteSettings() {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;

    const refresh = () => {
      getLiveSiteSettings().then((data) => {
        if (active) {
          setSettings(data);
          setLoaded(true);
        }
      });
    };

    refresh();

    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<SiteSettings>;
      if (customEvent.detail) {
        setSettings(customEvent.detail);
        setLoaded(true);
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === "fcd_live_site_settings" && e.newValue) {
        try {
          setSettings({
            ...DEFAULT_SITE_SETTINGS,
            ...(JSON.parse(e.newValue) as Partial<SiteSettings>),
          });
          setLoaded(true);
        } catch {
          // ignore
        }
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    };

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        channel = new BroadcastChannel("fcd_settings_channel");
        channel.onmessage = (ev) => {
          if (ev.data && typeof ev.data === "object") {
            setSettings({
              ...DEFAULT_SITE_SETTINGS,
              ...(ev.data as Partial<SiteSettings>),
            });
            setLoaded(true);
          }
        };
      } catch {
        // ignore
      }
    }

    window.addEventListener(SETTINGS_SYNC_EVENT, handleUpdate);
    window.addEventListener("storage", handleStorage);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      active = false;
      window.removeEventListener(SETTINGS_SYNC_EVENT, handleUpdate);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", handleVisibility);
      channel?.close();
    };
  }, []);

  return { settings, loaded };
}
