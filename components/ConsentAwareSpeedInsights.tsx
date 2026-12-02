"use client";

import React from "react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { useCookieConsent } from "./CookieConsent";

export function ConsentAwareSpeedInsights() {
  const { consent, isHydrated } = useCookieConsent();

  if (!isHydrated || !consent.analytics) {
    return null;
  }

  return <SpeedInsights />;
}
