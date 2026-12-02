"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  Users,
  Tag,
  Plane,
  Mountain,
  Car,
  Bike,
  Key,
  MessageSquare,
  ArrowRight,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import type { DashboardPayload } from "@/lib/store";

export default function AdminDashboardPage() {
  const [range, setRange] = useState<"7d" | "30d">("7d");
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const fetchDashboardData = useCallback(async (selectedRange: "7d" | "30d") => {
    try {
      const res = await fetch(`/api/admin/dashboard?range=${selectedRange}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }
      const payload = (await res.json()) as DashboardPayload;
      setData(payload);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchDashboardData(range);
    }, 0);

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchDashboardData(range);
      }
    }, 15000);

    return () => {
      clearTimeout(t);
      clearInterval(interval);
    };
  }, [fetchDashboardData, range]);

  const stats = data?.stats ?? {
    totalBookings: 0,
    totalRentals: 0,
    totalMessages: 0,
    unreadMessages: 0,
    pendingCount: 0,
    confirmedCount: 0,
    uniqueCustomers: 0,
    activePricesCount: 0,
  };

  const chartSeries = useMemo(() => data?.chartSeries ?? [], [data]);
  const recentSubmissions = data?.recentSubmissions ?? [];

  const chartGeometry = useMemo(() => {
    if (chartSeries.length === 0) {
      return {
        maxVal: 4,
        linePath: "",
        areaPath: "",
        points: [] as Array<{
          x: number;
          y: number;
          xPct: number;
          yPct: number;
          label: string;
          total: number;
          bookings: number;
          rentals: number;
          messages: number;
          dateKey: string;
        }>,
      };
    }
    const maxRaw = Math.max(...chartSeries.map((d) => d.total), 0);
    const maxVal = Math.max(4, Math.ceil(maxRaw / 4) * 4);
    const width = 500;
    const height = 176;
    const padX = 12;
    const padY = 12;
    const usableW = width - padX * 2;
    const usableH = height - padY * 2;

    const points = chartSeries.map((pt, idx) => {
      const x =
        chartSeries.length === 1
          ? width / 2
          : padX + (idx / (chartSeries.length - 1)) * usableW;
      const y = height - padY - (pt.total / maxVal) * usableH;
      return {
        x,
        y,
        xPct: (x / width) * 100,
        yPct: (y / height) * 100,
        label: pt.label,
        total: pt.total,
        bookings: pt.bookings,
        rentals: pt.rentals,
        messages: pt.messages,
        dateKey: pt.dateKey,
      };
    });

    const linePath = points
      .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");
    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)},${height} L ${points[0].x.toFixed(1)},${height} Z`
        : "";

    return { maxVal, linePath, areaPath, points };
  }, [chartSeries]);

  const activePoint =
    hoveredIndex !== null && chartGeometry.points[hoveredIndex]
      ? chartGeometry.points[hoveredIndex]
      : null;

  const handleChartMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (chartGeometry.points.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = ((e.clientX - rect.left) / rect.width) * 500;
    let closestIdx = 0;
    let closestDist = Infinity;
    for (let i = 0; i < chartGeometry.points.length; i++) {
      const dist = Math.abs(chartGeometry.points[i].x - relX);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = i;
      }
    }
    setHoveredIndex(closestIdx);
  };

  const xLabels = useMemo(() => {
    if (chartSeries.length <= 7) return chartSeries.map((p) => p.label);
    const step = Math.ceil(chartSeries.length / 6);
    return chartSeries
      .filter((_, idx) => idx === 0 || idx === chartSeries.length - 1 || idx % step === 0)
      .map((p) => p.label);
  }, [chartSeries]);

  const renderServiceIcon = (
    type: "plane" | "mountain" | "car" | "bike" | "key" | "message"
  ) => {
    switch (type) {
      case "plane":
        return <Plane className="w-4 h-4 text-gray-300" />;
      case "mountain":
        return <Mountain className="w-4 h-4 text-gray-300" />;
      case "bike":
        return <Bike className="w-4 h-4 text-gray-300" />;
      case "key":
        return <Key className="w-4 h-4 text-[#DFBA73]" />;
      case "message":
        return <MessageSquare className="w-4 h-4 text-[#60A5FA]" />;
      case "car":
      default:
        return <Car className="w-4 h-4 text-gray-300" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const s = status.toLowerCase();
    if (s === "confirmed" || s === "replied") {
      return (
        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#0D2818] text-[#34D399] border border-[#059669]/30 capitalize">
          {status}
        </span>
      );
    }
    if (s === "pending" || s === "unread") {
      return (
        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#332200] text-[#FBBF24] border border-[#D97706]/30 capitalize">
          {status}
        </span>
      );
    }
    if (s === "cancelled") {
      return (
        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#2D1214] text-[#F87171] border border-[#DC2626]/30 capitalize">
          {status}
        </span>
      );
    }
    return (
      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#182335] text-[#60A5FA] border border-[#3B82F6]/30 capitalize">
        {status}
      </span>
    );
  };

  return (
    <div className="space-y-7">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-[#9CA3AF] mt-1">
            Live business activity synced directly with customer submissions
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void fetchDashboardData(range);
          }}
          className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#131926] border border-[#212B3D] text-xs font-semibold text-gray-200 hover:text-white hover:bg-[#1A2233] transition-colors self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#DFBA73]" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-950/40 border border-red-800/60 text-red-200 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>Unable to load live database stats: {error}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void fetchDashboardData(range);
            }}
            className="px-3 py-1.5 rounded-lg bg-red-900/40 hover:bg-red-900/70 text-white font-semibold shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* 4 Live Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0D121B] border border-[#1C2433] rounded-2xl p-5 hover:border-[#2C384F] transition-all">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#241B0E] border border-[#DFBA73]/30 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5 text-[#DFBA73]" />
            </div>
            <div>
              <p className="text-xs text-[#9CA3AF] font-medium">Total Inquiries</p>
              <h3 className="text-2xl font-extrabold text-white mt-0.5">
                {stats.totalBookings + stats.totalRentals}
              </h3>
              <p className="text-[11px] font-medium text-gray-400 mt-0.5">
                {stats.totalBookings} transfers · {stats.totalRentals} rentals
              </p>
            </div>
          </div>
        </div>

        <div className="bg-[#0D121B] border border-[#1C2433] rounded-2xl p-5 hover:border-[#2C384F] transition-all">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#241B0E] border border-[#DFBA73]/30 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 text-[#DFBA73]" />
            </div>
            <div>
              <p className="text-xs text-[#9CA3AF] font-medium">Pending Action</p>
              <h3 className="text-2xl font-extrabold text-white mt-0.5">
                {stats.pendingCount + stats.unreadMessages}
              </h3>
              <p className="text-[11px] font-medium text-[#FBBF24] mt-0.5">
                {stats.pendingCount} pending · {stats.unreadMessages} unread msgs
              </p>
            </div>
          </div>
        </div>

        <div className="bg-[#0D121B] border border-[#1C2433] rounded-2xl p-5 hover:border-[#2C384F] transition-all">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#241B0E] border border-[#DFBA73]/30 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-[#DFBA73]" />
            </div>
            <div>
              <p className="text-xs text-[#9CA3AF] font-medium">Unique Customers</p>
              <h3 className="text-2xl font-extrabold text-white mt-0.5">
                {stats.uniqueCustomers}
              </h3>
              <p className="text-[11px] font-medium text-gray-400 mt-0.5">
                {stats.totalMessages} contact messages
              </p>
            </div>
          </div>
        </div>

        <div className="bg-[#0D121B] border border-[#1C2433] rounded-2xl p-5 hover:border-[#2C384F] transition-all">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#241B0E] border border-[#DFBA73]/30 flex items-center justify-center shrink-0">
              <Tag className="w-5 h-5 text-[#DFBA73]" />
            </div>
            <div>
              <p className="text-xs text-[#9CA3AF] font-medium">Active Tariffs</p>
              <h3 className="text-2xl font-extrabold text-white mt-0.5">
                {stats.activePricesCount}
              </h3>
              <p className="text-[11px] font-medium text-[#10B981] mt-0.5">
                {stats.confirmedCount} confirmed / completed
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Lower Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Live Inquiries Chart (7 cols) */}
        <div className="lg:col-span-7 bg-[#0D121B] border border-[#1C2433] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-bold text-white">Inquiries & Dispatch Overview</h2>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Daily bookings, car rentals, and contact messages
              </p>
            </div>

            <div className="flex items-center gap-1 bg-[#121824] border border-[#222C3E] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setHoveredIndex(null);
                  setRange("7d");
                }}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  range === "7d" ? "bg-[#DFBA73] text-black" : "text-gray-400 hover:text-white"
                }`}
              >
                7 Days
              </button>
              <button
                type="button"
                onClick={() => {
                  setHoveredIndex(null);
                  setRange("30d");
                }}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  range === "30d" ? "bg-[#DFBA73] text-black" : "text-gray-400 hover:text-white"
                }`}
              >
                30 Days
              </button>
            </div>
          </div>

          <div className="w-full relative pt-2 pb-1">
            <div className="flex items-center gap-3">
              <div className="flex flex-col justify-between h-44 text-[11px] text-gray-500 font-mono select-none pr-1 text-right min-w-[24px]">
                <span>{chartGeometry.maxVal}</span>
                <span>{Math.round(chartGeometry.maxVal * 0.66)}</span>
                <span>{Math.round(chartGeometry.maxVal * 0.33)}</span>
                <span>0</span>
              </div>

              <div
                className="flex-1 h-44 relative select-none cursor-crosshair"
                onMouseMove={handleChartMouseMove}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                  <div className="border-b border-[#1A2230]/70 w-full" />
                  <div className="border-b border-[#1A2230]/70 w-full" />
                  <div className="border-b border-[#1A2230]/70 w-full" />
                  <div className="border-b border-[#1A2230]/70 w-full" />
                </div>

                {chartGeometry.points.length > 0 && (
                  <>
                    <svg
                      viewBox="0 0 500 176"
                      preserveAspectRatio="none"
                      className="w-full h-full overflow-visible pointer-events-none"
                    >
                      <defs>
                        <linearGradient id="goldArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#DFBA73" stopOpacity="0.32" />
                          <stop offset="60%" stopColor="#DFBA73" stopOpacity="0.08" />
                          <stop offset="100%" stopColor="#DFBA73" stopOpacity="0" />
                        </linearGradient>
                      </defs>

                      <path d={chartGeometry.areaPath} fill="url(#goldArea)" />
                      <path
                        d={chartGeometry.linePath}
                        fill="none"
                        stroke="#DFBA73"
                        strokeWidth="2.5"
                        vectorEffect="non-scaling-stroke"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>

                    {/* Active Vertical Crosshair */}
                    {activePoint && (
                      <div
                        className="absolute top-0 bottom-0 w-px border-l border-dashed border-[#DFBA73]/50 pointer-events-none"
                        style={{ left: `${activePoint.xPct}%` }}
                      />
                    )}

                    {/* Crisp Circular Data Points */}
                    {chartGeometry.points.map((pt, idx) => {
                      const isActive = hoveredIndex === idx;
                      return (
                        <div
                          key={pt.dateKey}
                          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none transition-all duration-150 ${
                            isActive
                              ? "w-3.5 h-3.5 bg-white border-2 border-[#DFBA73] shadow-[0_0_12px_rgba(223,186,115,0.85)] z-10"
                              : pt.total > 0
                              ? "w-2.5 h-2.5 bg-white border-2 border-[#DFBA73]"
                              : "w-1.5 h-1.5 bg-[#DFBA73]"
                          }`}
                          style={{ left: `${pt.xPct}%`, top: `${pt.yPct}%` }}
                        />
                      );
                    })}

                    {/* Hover Tooltip with Breakdown */}
                    {activePoint && (
                      <div
                        className="absolute z-20 pointer-events-none min-w-[172px] rounded-xl bg-[#0A0E15]/95 backdrop-blur-md border border-[#DFBA73]/40 px-3.5 py-2.5 shadow-2xl"
                        style={{
                          left: `${activePoint.xPct}%`,
                          top:
                            activePoint.yPct < 45
                              ? `${activePoint.yPct + 8}%`
                              : `${activePoint.yPct - 8}%`,
                          transform: `${
                            activePoint.xPct > 70
                              ? "translateX(-92%)"
                              : activePoint.xPct < 25
                              ? "translateX(-8%)"
                              : "translateX(-50%)"
                          } ${activePoint.yPct < 45 ? "translateY(0%)" : "translateY(-100%)"}`,
                        }}
                      >
                        <div className="flex items-center justify-between gap-3 border-b border-[#1E2738] pb-1.5 mb-1.5">
                          <span className="text-[11px] font-bold text-white">
                            {activePoint.label} · {activePoint.dateKey}
                          </span>
                          <span className="text-[11px] font-extrabold text-[#DFBA73]">
                            {activePoint.total}
                          </span>
                        </div>
                        <div className="space-y-1 text-[11px]">
                          <div className="flex items-center justify-between gap-4 text-gray-300">
                            <span>Bookings</span>
                            <span className="font-mono font-semibold text-white">
                              {activePoint.bookings}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-gray-300">
                            <span>Car Rentals</span>
                            <span className="font-mono font-semibold text-white">
                              {activePoint.rentals}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-gray-300">
                            <span>Messages</span>
                            <span className="font-mono font-semibold text-white">
                              {activePoint.messages}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="flex justify-between pl-8 pr-1 mt-3 text-[11px] text-gray-500 font-medium select-none">
              {xLabels.map((lbl, idx) => (
                <span key={`${lbl}-${idx}`}>{lbl}</span>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Recent Submissions (5 cols) */}
        <div className="lg:col-span-5 bg-[#0D121B] border border-[#1C2433] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-bold text-white">Recent Customer Submissions</h2>
            <Link
              href="/admin/bookings"
              className="text-xs text-[#DFBA73] hover:text-[#E8C888] font-semibold flex items-center gap-1 transition-colors"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentSubmissions.length > 0 ? (
            <div className="space-y-3">
              {recentSubmissions.map((item) => (
                <Link
                  key={`${item.kind}-${item.id}`}
                  href="/admin/bookings"
                  className="flex items-center justify-between p-3 rounded-xl bg-[#101622] hover:bg-[#141B28] transition-colors border border-transparent hover:border-[#202A3C]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#161D2A] border border-[#232D3F] flex items-center justify-center shrink-0">
                      {renderServiceIcon(item.iconType)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-white truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5 truncate">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 ml-3">{getStatusBadge(item.status)}</div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="py-12 px-4 text-center rounded-xl bg-[#101622] border border-dashed border-[#222C3E]">
              <p className="text-xs font-semibold text-gray-300">No customer submissions yet</p>
              <p className="text-[11px] text-gray-500 mt-1">
                New transfer bookings, car rentals, and contact messages will appear here in real time.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
