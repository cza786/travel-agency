"use client";

import { useState, useEffect } from "react";
import { getLivePrices, PricingEntry, DEFAULT_PRICES } from "./pricing";

export function useLivePricing() {
  const [prices, setPrices] = useState<PricingEntry[]>(DEFAULT_PRICES);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;

    const refresh = () => {
      getLivePrices().then((data) => {
        if (active) {
          setPrices(data);
          setLoaded(true);
        }
      });
    };

    refresh();

    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<PricingEntry[]>;
      if (customEvent.detail) {
        setPrices(customEvent.detail);
        setLoaded(true);
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === "fcd_live_pricing_store" && e.newValue) {
        try {
          setPrices(JSON.parse(e.newValue) as PricingEntry[]);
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
        channel = new BroadcastChannel("fcd_pricing_channel");
        channel.onmessage = (ev) => {
          if (Array.isArray(ev.data)) {
            setPrices(ev.data as PricingEntry[]);
            setLoaded(true);
          }
        };
      } catch {
        // ignore
      }
    }

    window.addEventListener("fcd_pricing_updated", handleUpdate);
    window.addEventListener("storage", handleStorage);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      active = false;
      window.removeEventListener("fcd_pricing_updated", handleUpdate);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", handleVisibility);
      channel?.close();
    };
  }, []);

  const getPrice = (id: string, fallbackDefault?: string): string => {
    const item = prices.find((p) => p.id === id);
    if (!item) return loaded ? "" : fallbackDefault || "";
    if (item.status !== "Active") return "";
    return item.price;
  };

  const getNumericPrice = (id: string, fallbackDefault: number = 0): number => {
    const item = prices.find((p) => p.id === id && p.status === "Active");
    return item ? item.numericPrice : fallbackDefault;
  };

  const getActiveByCategory = (category: PricingEntry["category"]): PricingEntry[] => {
    return prices.filter((p) => p.category === category && p.status === "Active");
  };

  return { prices, loaded, getPrice, getNumericPrice, getActiveByCategory };
}
