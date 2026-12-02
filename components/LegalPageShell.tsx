import React from "react";
import { Link } from "@/i18n/routing";
import { ArrowLeft, ShieldCheck } from "lucide-react";

interface LegalPageShellProps {
  badge: string;
  title: string;
  subtitle: string;
  lastUpdated: string;
  backLabel: string;
  children: React.ReactNode;
}

export function LegalPageShell({
  badge,
  title,
  subtitle,
  lastUpdated,
  backLabel,
  children,
}: LegalPageShellProps) {
  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-12 pb-16 sm:pb-24 space-y-6 sm:space-y-8">
      {/* Header Card */}
      <section className="relative rounded-2xl sm:rounded-3xl overflow-hidden border border-hairline bg-gradient-to-b from-graphite to-obsidian-soft p-6 sm:p-8 md:p-10 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#DFBA73]/10 border border-[#DFBA73]/30 text-[#DFBA73] text-[11px] font-semibold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{badge}</span>
          </div>
          <span className="text-xs text-silver-muted">{lastUpdated}</span>
        </div>

        <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight leading-tight">
          {title}
        </h1>
        <p className="mt-3 text-xs sm:text-sm md:text-base text-silver-muted leading-relaxed max-w-3xl">
          {subtitle}
        </p>

        <div className="mt-5 pt-4 border-t border-hairline/60">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-platinum-mid hover:text-[#DFBA73] transition-colors"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" strokeWidth={1.75} />
            <span>{backLabel}</span>
          </Link>
        </div>
      </section>

      {/* Main Content */}
      <div className="space-y-6">{children}</div>
    </div>
  );
}
