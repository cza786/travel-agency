"use client";

import React from "react";
import Image from "next/image";
import { useSiteSettings } from "@/lib/useSiteSettings";

interface LogoProps {
  className?: string;
  size?: "default" | "navbar" | "footer" | "large";
  imgClassName?: string;
  width?: number;
  height?: number;
  priority?: boolean;
}

export function Logo({
  className = "",
  size = "default",
  imgClassName = "",
  width,
  height,
  priority = true,
}: LogoProps) {
  const { settings } = useSiteSettings();

  let sizeClasses = "h-11 sm:h-12 md:h-14 lg:h-15";
  let defaultWidth = 240;
  let defaultHeight = 155;

  if (size === "navbar") {
    sizeClasses = "h-11 sm:h-12 md:h-14 lg:h-16";
    defaultWidth = 240;
    defaultHeight = 155;
  } else if (size === "footer") {
    sizeClasses = "h-16 sm:h-20 md:h-24 lg:h-28";
    defaultWidth = 300;
    defaultHeight = 194;
  } else if (size === "large") {
    sizeClasses = "h-20 sm:h-24 md:h-28";
    defaultWidth = 340;
    defaultHeight = 220;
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
        alt={`${settings.companyName} - VIP Chauffeur & Transfers Zell am See`}
        width={width || defaultWidth}
        height={height || defaultHeight}
        priority={priority}
        unoptimized={logoSrc.startsWith("data:") || logoSrc.startsWith("http") || logoSrc.endsWith(".svg")}
        className={`w-auto ${imgClassName || sizeClasses} max-w-full object-contain mix-blend-screen`}
      />
    </div>
  );
}
