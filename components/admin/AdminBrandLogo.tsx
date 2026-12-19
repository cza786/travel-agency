"use client";

import React from "react";
import Image from "next/image";
import { useSiteSettings } from "@/lib/useSiteSettings";

interface AdminBrandLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  priority?: boolean;
}

export function AdminBrandLogo({
  className = "",
  size = "md",
  priority = true,
}: AdminBrandLogoProps) {
  const { settings } = useSiteSettings();
  let sizeClasses = "h-14";
  let width = 200;
  let height = 129;

  if (size === "sm") {
    sizeClasses = "h-10";
    width = 140;
    height = 90;
  } else if (size === "lg") {
    sizeClasses = "h-18 sm:h-20";
    width = 280;
    height = 181;
  }

  const logoSrc =
    !settings.logoUrl || settings.logoUrl === "/images/logo.png"
      ? "/images/Cars/Taxi_Zell_Logo.png"
      : settings.logoUrl;

  return (
    <div className={`relative inline-flex items-center justify-center select-none ${className}`}>
      <Image
        key={logoSrc}
        src={logoSrc}
        alt={`${settings.companyName} - VIP Chauffeur & Transfers`}
        width={width}
        height={height}
        priority={priority}
        unoptimized={logoSrc.startsWith("data:") || logoSrc.startsWith("http") || logoSrc.endsWith(".svg")}
        className={`w-auto ${sizeClasses} max-w-full object-contain mix-blend-screen`}
      />
    </div>
  );
}
