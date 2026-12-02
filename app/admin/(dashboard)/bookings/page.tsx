"use client";

import React, { Suspense, useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import {
  Search,
  ExternalLink,
  Mail,
  Car,
  RefreshCw,
  MessageSquare,
  Key,
  Trash2,
  AlertCircle,
  CheckCircle2,
  X,
} from "lucide-react";
import type { StatusNotificationResult } from "@/lib/statusNotifications";

interface BookingRecord {
  id: string;
  reference_id: string;
  full_name: string;
  email: string;
  phone: string;
  pickup: string;
  dropoff: string;
  date: string;
  time: string;
  flight_number?: string;
  passengers: number;
  luggage: number;
  vehicle: string;
  notes?: string;
  status: "pending" | "confirmed" | "completed" | "cancelled";
  created_at: string;
}

interface RentalRecord {
  id: string;
  reference_id: string;
  name: string;
  email: string;
  phone: string;
  pickup: string;
  start_date: string;
  end_date: string;
  notes?: string;
  status: "pending" | "confirmed" | "completed" | "cancelled";
  created_at: string;
}

interface ContactRecord {
  id: string;
  name: string;
  email: string;
  message: string;
  locale: string;
  status: "unread" | "read" | "replied";
  created_at: string;
}

function AdminBookingsContent({ initialQuery }: { initialQuery: string }) {
  const [activeTab, setActiveTab] = useState<"transfers" | "rentals" | "messages">("transfers");
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [rentals, setRentals] = useState<RentalRecord[]>([]);
  const [messages, setMessages] = useState<ContactRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [selectedBooking, setSelectedBooking] = useState<BookingRecord | null>(null);
  const [selectedRental, setSelectedRental] = useState<RentalRecord | null>(null);
  const [selectedMessage, setSelectedMessage] = useState<ContactRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    type: "booking" | "rental" | "message";
    id: string;
    label: string;
  } | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    label: string;
    status: string;
    notification: StatusNotificationResult;
  } | null>(null);

  const fetchAllData = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/bookings", { cache: "no-store" });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        bookings?: BookingRecord[];
        rentals?: RentalRecord[];
        messages?: ContactRecord[];
      };

      setBookings(data.bookings ?? []);
      setRentals(data.rentals ?? []);
      setMessages(data.messages ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch customer submissions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchAllData();
    }, 0);

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchAllData();
      }
    }, 15000);

    return () => {
      clearTimeout(t);
      clearInterval(interval);
    };
  }, [fetchAllData]);

  const patchInquiryStatus = async (
    type: "booking" | "rental" | "message",
    id: string,
    status: string,
    label?: string
  ) => {
    const res = await fetch("/api/admin/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, id, status }),
    });
    if (!res.ok) {
      const errJson = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errJson.error || `HTTP ${res.status}`);
    }
    const payload = (await res.json().catch(() => ({}))) as {
      notification?: StatusNotificationResult;
    };
    if (payload.notification?.triggered && label) {
      setStatusNotice({
        label,
        status,
        notification: payload.notification,
      });
    }
  };

  const handleUpdateBookingStatus = async (
    bookingId: string,
    newStatus: BookingRecord["status"]
  ) => {
    const previous = bookings;
    const target = bookings.find((b) => b.id === bookingId);
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: newStatus } : b))
    );
    if (selectedBooking && selectedBooking.id === bookingId) {
      setSelectedBooking({ ...selectedBooking, status: newStatus });
    }

    try {
      const res = await fetch("/api/admin/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "booking", id: bookingId, status: newStatus }),
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }
      await patchInquiryStatus(
        "booking",
        bookingId,
        newStatus,
        target ? `${target.full_name} (${target.reference_id})` : bookingId
      );
    } catch (err) {
      setBookings(previous);
      setError(err instanceof Error ? err.message : "Failed to update booking status.");
    }
  };

  const handleUpdateRentalStatus = async (
    rentalId: string,
    newStatus: RentalRecord["status"]
  ) => {
    const previous = rentals;
    const target = rentals.find((r) => r.id === rentalId);
    setRentals((prev) =>
      prev.map((r) => (r.id === rentalId ? { ...r, status: newStatus } : r))
    );
    if (selectedRental && selectedRental.id === rentalId) {
      setSelectedRental({ ...selectedRental, status: newStatus });
    }

    try {
      const res = await fetch("/api/admin/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "rental", id: rentalId, status: newStatus }),
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }
      await patchInquiryStatus(
        "rental",
        rentalId,
        newStatus,
        target ? `${target.name} (${target.reference_id})` : rentalId
      );
    } catch (err) {
      setRentals(previous);
      setError(err instanceof Error ? err.message : "Failed to update rental status.");
    }
  };

  const handleUpdateMessageStatus = async (
    messageId: string,
    newStatus: ContactRecord["status"]
  ) => {
    const previous = messages;
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, status: newStatus } : m))
    );
    if (selectedMessage && selectedMessage.id === messageId) {
      setSelectedMessage({ ...selectedMessage, status: newStatus });
    }

    try {
      const res = await fetch("/api/admin/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "message", id: messageId, status: newStatus }),
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }
      await patchInquiryStatus("message", messageId, newStatus);
    } catch (err) {
      setMessages(previous);
      setError(err instanceof Error ? err.message : "Failed to update message status.");
    }
  };

  const confirmDeleteRecord = async () => {
    if (!deleteTarget) return;
    const { type, id } = deleteTarget;

    try {
      const res = await fetch(
        `/api/admin/bookings?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }
      if (type === "booking") setBookings((prev) => prev.filter((b) => b.id !== id));
      if (type === "rental") setRentals((prev) => prev.filter((r) => r.id !== id));
      if (type === "message") setMessages((prev) => prev.filter((m) => m.id !== id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete record.");
      setDeleteTarget(null);
    }
  };

  const q = searchQuery.toLowerCase();

  const filteredBookings = bookings.filter((b) => {
    const matchesStatus =
      statusFilter === "all" || b.status.toLowerCase() === statusFilter.toLowerCase();
    const matchesSearch =
      !q ||
      b.full_name?.toLowerCase().includes(q) ||
      b.email?.toLowerCase().includes(q) ||
      b.reference_id?.toLowerCase().includes(q) ||
      b.pickup?.toLowerCase().includes(q) ||
      b.dropoff?.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const filteredRentals = rentals.filter((r) => {
    const matchesStatus =
      statusFilter === "all" || r.status.toLowerCase() === statusFilter.toLowerCase();
    const matchesSearch =
      !q ||
      r.name?.toLowerCase().includes(q) ||
      r.email?.toLowerCase().includes(q) ||
      r.reference_id?.toLowerCase().includes(q) ||
      r.pickup?.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const filteredMessages = messages.filter((m) => {
    const matchesStatus =
      statusFilter === "all" || m.status.toLowerCase() === statusFilter.toLowerCase();
    const matchesSearch =
      !q ||
      m.name?.toLowerCase().includes(q) ||
      m.email?.toLowerCase().includes(q) ||
      m.message?.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Reservations & Inquiries
          </h1>
          <p className="text-xs sm:text-sm text-[#9CA3AF] mt-1">
            Real-time customer submissions synced with customer website
          </p>
        </div>

        <button
          onClick={() => {
            setLoading(true);
            void fetchAllData();
          }}
          className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#131926] border border-[#212B3D] text-xs font-semibold text-gray-200 hover:text-white hover:bg-[#1A2233] transition-colors self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#DFBA73]" : ""}`} />
          <span>Sync Now</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-950/40 border border-red-800/60 text-red-200 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void fetchAllData();
            }}
            className="px-3 py-1.5 rounded-lg bg-red-900/40 hover:bg-red-900/70 text-white font-semibold shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {statusNotice && (() => {
        const emailFailed = Boolean(statusNotice.notification.email?.error);
        const emailSent = Boolean(statusNotice.notification.email?.sent);
        return (
          <div
            className={`p-4 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${emailFailed
              ? "bg-amber-950/35 border-amber-700/50 text-amber-100"
              : "bg-[#0D2016] border-emerald-700/50 text-emerald-100"
              }`}
          >
            <div className="flex items-start sm:items-center gap-2.5">
              {emailFailed ? (
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
              )}
              <div className="space-y-1">
                <p className="font-semibold text-white">
                  {statusNotice.label} marked as{" "}
                  <span className="capitalize text-[#DFBA73]">{statusNotice.status}</span>
                </p>
                <p
                  className={`text-[11px] flex flex-wrap items-center gap-x-3 gap-y-1 ${emailFailed ? "text-amber-200/90" : "text-emerald-200/80"
                    }`}
                >
                  <span>
                    Email ({statusNotice.notification.customerEmail}):{" "}
                    {emailSent
                      ? "Sent via Resend"
                      : statusNotice.notification.email?.simulated
                        ? "Simulated (RESEND_API_KEY not set)"
                        : statusNotice.notification.email?.disabled
                          ? "Disabled in Settings"
                          : statusNotice.notification.email?.error || "Skipped"}
                  </span>
                  {statusNotice.notification.whatsapp?.sent ? (
                    <>
                      <span>•</span>
                      <span>
                        WhatsApp ({statusNotice.notification.customerPhone}): Sent (
                        {statusNotice.notification.whatsapp.provider})
                      </span>
                    </>
                  ) : statusNotice.notification.whatsapp?.error ? (
                    <>
                      <span>•</span>
                      <span>
                        WhatsApp ({statusNotice.notification.customerPhone}):{" "}
                        {statusNotice.notification.whatsapp.error}
                      </span>
                    </>
                  ) : null}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!statusNotice.notification.whatsapp?.sent &&
                statusNotice.notification.whatsapp?.whatsappUrl && (
                  <a
                    href={statusNotice.notification.whatsapp.whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#20BD5A] text-black font-bold text-[11px] transition-colors"
                  >
                    <span>Send WhatsApp</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              <button
                type="button"
                onClick={() => setStatusNotice(null)}
                aria-label="Dismiss notification"
                className="p-1 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* Main Tab Navigation */}
      <div className="flex items-center gap-2 border-b border-[#1C2433] pb-2 overflow-x-auto select-none">
        <button
          onClick={() => {
            setActiveTab("transfers");
            setStatusFilter("all");
          }}
          className={`cursor-pointer px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 ${activeTab === "transfers"
            ? "bg-[#DFBA73] text-black shadow-lg shadow-amber-950/20"
            : "bg-[#0D121B] text-gray-400 hover:text-white hover:bg-[#121824]"
            }`}
        >
          <Car className="w-4 h-4" />
          <span>Transfer Bookings</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${activeTab === "transfers" ? "bg-black/20 text-black" : "bg-[#1E2638] text-gray-300"
              }`}
          >
            {bookings.length}
          </span>
        </button>

        <button
          onClick={() => {
            setActiveTab("rentals");
            setStatusFilter("all");
          }}
          className={`cursor-pointer px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 ${activeTab === "rentals"
            ? "bg-[#DFBA73] text-black shadow-lg shadow-amber-950/20"
            : "bg-[#0D121B] text-gray-400 hover:text-white hover:bg-[#121824]"
            }`}
        >
          <Key className="w-4 h-4" />
          <span>Car Rentals</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${activeTab === "rentals" ? "bg-black/20 text-black" : "bg-[#1E2638] text-gray-300"
              }`}
          >
            {rentals.length}
          </span>
        </button>

        <button
          onClick={() => {
            setActiveTab("messages");
            setStatusFilter("all");
          }}
          className={`cursor-pointer px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 ${activeTab === "messages"
            ? "bg-[#DFBA73] text-black shadow-lg shadow-amber-950/20"
            : "bg-[#0D121B] text-gray-400 hover:text-white hover:bg-[#121824]"
            }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Contact Messages</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${activeTab === "messages" ? "bg-black/20 text-black" : "bg-[#1E2638] text-gray-300"
              }`}
          >
            {messages.length}
          </span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#0D121B] border border-[#1C2433] rounded-2xl p-4">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeTab === "transfers"
                ? "Search by customer name, ref ID, route or email..."
                : activeTab === "rentals"
                  ? "Search by renter name, ref ID, pickup or email..."
                  : "Search by contact name, message or email..."
            }
            className="w-full bg-[#111723] border border-[#212B3D] focus:border-[#DFBA73] rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-white placeholder-gray-500 outline-none transition-colors"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto select-none pt-1 sm:pt-0">
          {(activeTab === "messages"
            ? ["all", "unread", "read", "replied"]
            : ["all", "pending", "confirmed", "completed", "cancelled"]
          ).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize whitespace-nowrap cursor-pointer transition-all ${statusFilter === st
                ? "bg-[#DFBA73] text-black shadow-sm"
                : "bg-[#111723] text-gray-400 hover:text-white hover:bg-[#161E2D]"
                }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: TRANSFER BOOKINGS */}
      {activeTab === "transfers" && (
        <div className="bg-[#0D121B] border border-[#1C2433] rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1A2230] text-[12px] font-semibold text-[#8E97A6] uppercase tracking-wider bg-[#0B0F17]">
                  <th className="py-4 px-6">Reference & Guest</th>
                  <th className="py-4 px-6">Route</th>
                  <th className="py-4 px-6">Date & Time</th>
                  <th className="py-4 px-6">Vehicle</th>
                  <th className="py-4 px-6">Status</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#161D29] text-xs sm:text-sm text-gray-200">
                {filteredBookings.map((b) => (
                  <tr key={b.id} className="hover:bg-[#111723] transition-colors">
                    <td className="py-4 px-6">
                      <p className="font-bold text-white">{b.full_name}</p>
                      <p className="text-[11px] text-[#DFBA73] font-mono mt-0.5">{b.reference_id}</p>
                      <p className="text-[11px] text-gray-400">{b.phone}</p>
                    </td>

                    <td className="py-4 px-6">
                      <div className="max-w-xs space-y-0.5">
                        <p className="text-white font-medium truncate flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                          {b.pickup}
                        </p>
                        <p className="text-gray-400 truncate flex items-center gap-1.5 text-xs">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                          {b.dropoff}
                        </p>
                      </div>
                    </td>

                    <td className="py-4 px-6">
                      <p className="font-medium text-white">{b.date}</p>
                      <p className="text-[11px] text-gray-400">{b.time} Uhr</p>
                      {b.flight_number && (
                        <span className="inline-block mt-0.5 text-[10px] font-mono bg-[#161D2A] text-gray-300 px-1.5 py-0.5 rounded">
                          ✈ {b.flight_number}
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-6">
                      <p className="font-medium text-white">{b.vehicle}</p>
                      <p className="text-[11px] text-gray-400">
                        {b.passengers} Guests · {b.luggage} Bags
                      </p>
                    </td>

                    <td className="py-4 px-6">
                      <select
                        value={b.status}
                        onChange={(e) =>
                          handleUpdateBookingStatus(
                            b.id,
                            e.target.value as BookingRecord["status"]
                          )
                        }
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border outline-none cursor-pointer ${b.status === "confirmed"
                          ? "bg-[#0D2818] text-[#34D399] border-[#059669]/40"
                          : b.status === "pending"
                            ? "bg-[#332200] text-[#FBBF24] border-[#D97706]/40"
                            : b.status === "cancelled"
                              ? "bg-[#2D1214] text-[#F87171] border-[#DC2626]/40"
                              : "bg-[#182335] text-[#60A5FA] border-[#3B82F6]/40"
                          }`}
                      >
                        <option value="pending" className="bg-[#121824] text-white">Pending</option>
                        <option value="confirmed" className="bg-[#121824] text-white">Confirmed</option>
                        <option value="completed" className="bg-[#121824] text-white">Completed</option>
                        <option value="cancelled" className="bg-[#121824] text-white">Cancelled</option>
                      </select>
                    </td>

                    <td className="py-4 px-6 text-right">
                      <div className="inline-flex items-center gap-3">
                        <button
                          onClick={() => setSelectedBooking(b)}
                          className="cursor-pointer text-xs font-semibold text-[#DFBA73] hover:underline"
                        >
                          View
                        </button>
                        <button
                          onClick={() =>
                            setDeleteTarget({
                              type: "booking",
                              id: b.id,
                              label: `${b.full_name} (${b.reference_id})`,
                            })
                          }
                          title="Delete booking"
                          className="cursor-pointer text-gray-400 hover:text-red-400 transition-colors p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredBookings.length === 0 && (
            <div className="py-12 text-center text-gray-500 text-xs">
              {loading ? "Loading transfer bookings..." : "No transfer bookings found."}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CAR RENTALS */}
      {activeTab === "rentals" && (
        <div className="bg-[#0D121B] border border-[#1C2433] rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1A2230] text-[12px] font-semibold text-[#8E97A6] uppercase tracking-wider bg-[#0B0F17]">
                  <th className="py-4 px-6">Reference & Renter</th>
                  <th className="py-4 px-6">Pickup Location</th>
                  <th className="py-4 px-6">Rental Period</th>
                  <th className="py-4 px-6">Notes / Vehicle</th>
                  <th className="py-4 px-6">Status</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#161D29] text-xs sm:text-sm text-gray-200">
                {filteredRentals.map((r) => (
                  <tr key={r.id} className="hover:bg-[#111723] transition-colors">
                    <td className="py-4 px-6">
                      <p className="font-bold text-white">{r.name}</p>
                      <p className="text-[11px] text-[#DFBA73] font-mono mt-0.5">{r.reference_id}</p>
                      <p className="text-[11px] text-gray-400">{r.phone}</p>
                    </td>

                    <td className="py-4 px-6">
                      <p className="text-white font-medium">{r.pickup}</p>
                    </td>

                    <td className="py-4 px-6">
                      <p className="font-medium text-white">
                        {r.start_date} → {r.end_date}
                      </p>
                      <p className="text-[11px] text-gray-400">
                        {new Date(r.created_at).toLocaleDateString()}
                      </p>
                    </td>

                    <td className="py-4 px-6 max-w-xs">
                      <p className="text-gray-300 text-xs truncate">
                        {r.notes || "Standard fleet"}
                      </p>
                    </td>

                    <td className="py-4 px-6">
                      <select
                        value={r.status}
                        onChange={(e) =>
                          handleUpdateRentalStatus(
                            r.id,
                            e.target.value as RentalRecord["status"]
                          )
                        }
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border outline-none cursor-pointer ${r.status === "confirmed"
                          ? "bg-[#0D2818] text-[#34D399] border-[#059669]/40"
                          : r.status === "pending"
                            ? "bg-[#332200] text-[#FBBF24] border-[#D97706]/40"
                            : r.status === "cancelled"
                              ? "bg-[#2D1214] text-[#F87171] border-[#DC2626]/40"
                              : "bg-[#182335] text-[#60A5FA] border-[#3B82F6]/40"
                          }`}
                      >
                        <option value="pending" className="bg-[#121824] text-white">Pending</option>
                        <option value="confirmed" className="bg-[#121824] text-white">Confirmed</option>
                        <option value="completed" className="bg-[#121824] text-white">Completed</option>
                        <option value="cancelled" className="bg-[#121824] text-white">Cancelled</option>
                      </select>
                    </td>

                    <td className="py-4 px-6 text-right">
                      <div className="inline-flex items-center gap-3">
                        <button
                          onClick={() => setSelectedRental(r)}
                          className="cursor-pointer text-xs font-semibold text-[#DFBA73] hover:underline"
                        >
                          View
                        </button>
                        <button
                          onClick={() =>
                            setDeleteTarget({
                              type: "rental",
                              id: r.id,
                              label: `${r.name} (${r.reference_id})`,
                            })
                          }
                          title="Delete rental"
                          className="cursor-pointer text-gray-400 hover:text-red-400 transition-colors p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredRentals.length === 0 && (
            <div className="py-12 text-center text-gray-500 text-xs">
              {loading ? "Loading car rentals..." : "No car rental inquiries found."}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CONTACT MESSAGES */}
      {activeTab === "messages" && (
        <div className="bg-[#0D121B] border border-[#1C2433] rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1A2230] text-[12px] font-semibold text-[#8E97A6] uppercase tracking-wider bg-[#0B0F17]">
                  <th className="py-4 px-6">Sender & Email</th>
                  <th className="py-4 px-6">Message</th>
                  <th className="py-4 px-6">Date</th>
                  <th className="py-4 px-6">Status</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#161D29] text-xs sm:text-sm text-gray-200">
                {filteredMessages.map((m) => (
                  <tr key={m.id} className="hover:bg-[#111723] transition-colors">
                    <td className="py-4 px-6">
                      <p className="font-bold text-white">{m.name}</p>
                      <p className="text-[11px] text-gray-400">{m.email}</p>
                      <span className="inline-block mt-0.5 text-[10px] uppercase font-mono bg-[#161D2A] text-gray-300 px-1.5 py-0.5 rounded">
                        Lang: {m.locale}
                      </span>
                    </td>

                    <td className="py-4 px-6 max-w-md">
                      <p className="text-gray-300 text-xs truncate font-medium">{m.message}</p>
                    </td>

                    <td className="py-4 px-6">
                      <p className="text-xs text-gray-300">
                        {new Date(m.created_at).toLocaleDateString()}
                      </p>
                      <p className="text-[11px] text-gray-500">
                        {new Date(m.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </td>

                    <td className="py-4 px-6">
                      <select
                        value={m.status}
                        onChange={(e) =>
                          handleUpdateMessageStatus(
                            m.id,
                            e.target.value as ContactRecord["status"]
                          )
                        }
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border outline-none cursor-pointer ${m.status === "unread"
                          ? "bg-[#332200] text-[#FBBF24] border-[#D97706]/40"
                          : m.status === "read"
                            ? "bg-[#182335] text-[#60A5FA] border-[#3B82F6]/40"
                            : "bg-[#0D2818] text-[#34D399] border-[#059669]/40"
                          }`}
                      >
                        <option value="unread" className="bg-[#121824] text-white">Unread</option>
                        <option value="read" className="bg-[#121824] text-white">Read</option>
                        <option value="replied" className="bg-[#121824] text-white">Replied</option>
                      </select>
                    </td>

                    <td className="py-4 px-6 text-right">
                      <div className="inline-flex items-center gap-3">
                        <button
                          onClick={() => setSelectedMessage(m)}
                          className="cursor-pointer text-xs font-semibold text-[#DFBA73] hover:underline"
                        >
                          View
                        </button>
                        <button
                          onClick={() =>
                            setDeleteTarget({
                              type: "message",
                              id: m.id,
                              label: `${m.name} (${m.email})`,
                            })
                          }
                          title="Delete message"
                          className="cursor-pointer text-gray-400 hover:text-red-400 transition-colors p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredMessages.length === 0 && (
            <div className="py-12 text-center text-gray-500 text-xs">
              {loading ? "Loading contact messages..." : "No contact messages found."}
            </div>
          )}
        </div>
      )}

      {/* Booking Detail Modal */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-[#0F141E] border border-[#222C3E] rounded-2xl shadow-2xl p-6 relative">
            <div className="flex justify-between items-start pb-4 border-b border-[#1C2433]">
              <div>
                <span className="text-[11px] text-[#DFBA73] font-mono font-bold">
                  {selectedBooking.reference_id}
                </span>
                <h3 className="text-lg font-bold text-white mt-0.5">
                  {selectedBooking.full_name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedBooking(null)}
                className="text-gray-400 hover:text-white p-1 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="py-4 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-[#131926] p-3.5 rounded-xl border border-[#212B3D]">
                <div>
                  <p className="text-gray-400">Phone</p>
                  <p className="font-semibold text-white mt-0.5">{selectedBooking.phone}</p>
                </div>
                <div>
                  <p className="text-gray-400">Email</p>
                  <p className="font-semibold text-white mt-0.5 truncate">{selectedBooking.email}</p>
                </div>
              </div>

              <div className="space-y-2 bg-[#131926] p-3.5 rounded-xl border border-[#212B3D]">
                <div>
                  <p className="text-gray-400">Pickup Location</p>
                  <p className="font-semibold text-white mt-0.5">{selectedBooking.pickup}</p>
                </div>
                <div>
                  <p className="text-gray-400">Destination</p>
                  <p className="font-semibold text-white mt-0.5">{selectedBooking.dropoff}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center bg-[#131926] p-3 rounded-xl border border-[#212B3D]">
                <div>
                  <p className="text-gray-400">Date</p>
                  <p className="font-semibold text-white mt-0.5">{selectedBooking.date}</p>
                </div>
                <div>
                  <p className="text-gray-400">Time</p>
                  <p className="font-semibold text-white mt-0.5">{selectedBooking.time}</p>
                </div>
                <div>
                  <p className="text-gray-400">Vehicle</p>
                  <p className="font-semibold text-white mt-0.5 truncate">{selectedBooking.vehicle}</p>
                </div>
              </div>

              {selectedBooking.notes && (
                <div className="bg-[#131926] p-3.5 rounded-xl border border-[#212B3D]">
                  <p className="text-gray-400">Customer Notes</p>
                  <p className="text-gray-200 mt-1 whitespace-pre-wrap">{selectedBooking.notes}</p>
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-[#1C2433]">
              <a
                href={`https://wa.me/${selectedBooking.phone.replace(/[^0-9]/g, "")}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-[#25D366] hover:underline"
              >
                <span>Chat on WhatsApp</span>
                <ExternalLink className="w-3 h-3" />
              </a>

              <button
                onClick={() => setSelectedBooking(null)}
                className="px-4 py-2 rounded-xl bg-[#DFBA73] text-black font-bold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rental Detail Modal */}
      {selectedRental && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-[#0F141E] border border-[#222C3E] rounded-2xl shadow-2xl p-6 relative">
            <div className="flex justify-between items-start pb-4 border-b border-[#1C2433]">
              <div>
                <span className="text-[11px] text-[#DFBA73] font-mono font-bold">
                  {selectedRental.reference_id}
                </span>
                <h3 className="text-lg font-bold text-white mt-0.5">
                  {selectedRental.name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedRental(null)}
                className="text-gray-400 hover:text-white p-1 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="py-4 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-[#131926] p-3.5 rounded-xl border border-[#212B3D]">
                <div>
                  <p className="text-gray-400">Phone</p>
                  <p className="font-semibold text-white mt-0.5">{selectedRental.phone}</p>
                </div>
                <div>
                  <p className="text-gray-400">Email</p>
                  <p className="font-semibold text-white mt-0.5 truncate">{selectedRental.email}</p>
                </div>
              </div>

              <div className="bg-[#131926] p-3.5 rounded-xl border border-[#212B3D]">
                <p className="text-gray-400">Pickup Location / Delivery Address</p>
                <p className="font-semibold text-white mt-0.5">{selectedRental.pickup}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-center bg-[#131926] p-3 rounded-xl border border-[#212B3D]">
                <div>
                  <p className="text-gray-400">Rental Start</p>
                  <p className="font-semibold text-white mt-0.5">{selectedRental.start_date}</p>
                </div>
                <div>
                  <p className="text-gray-400">Rental End</p>
                  <p className="font-semibold text-white mt-0.5">{selectedRental.end_date}</p>
                </div>
              </div>

              {selectedRental.notes && (
                <div className="bg-[#131926] p-3.5 rounded-xl border border-[#212B3D]">
                  <p className="text-gray-400">Requested Vehicle / Special Notes</p>
                  <p className="text-gray-200 mt-1 whitespace-pre-wrap">{selectedRental.notes}</p>
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-[#1C2433]">
              <a
                href={`https://wa.me/${selectedRental.phone.replace(/[^0-9]/g, "")}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-[#25D366] hover:underline"
              >
                <span>Chat on WhatsApp</span>
                <ExternalLink className="w-3 h-3" />
              </a>

              <button
                onClick={() => setSelectedRental(null)}
                className="px-4 py-2 rounded-xl bg-[#DFBA73] text-black font-bold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contact Message Detail Modal */}
      {selectedMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-[#0F141E] border border-[#222C3E] rounded-2xl shadow-2xl p-6 relative">
            <div className="flex justify-between items-start pb-4 border-b border-[#1C2433]">
              <div>
                <span className="text-[11px] text-[#DFBA73] font-mono font-bold uppercase">
                  Language: {selectedMessage.locale}
                </span>
                <h3 className="text-lg font-bold text-white mt-0.5">
                  {selectedMessage.name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedMessage(null)}
                className="text-gray-400 hover:text-white p-1 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="py-4 space-y-4 text-xs">
              <div className="bg-[#131926] p-3.5 rounded-xl border border-[#212B3D]">
                <p className="text-gray-400">Email Address</p>
                <p className="font-semibold text-white mt-0.5">{selectedMessage.email}</p>
              </div>

              <div className="bg-[#131926] p-3.5 rounded-xl border border-[#212B3D]">
                <p className="text-gray-400">Message Content</p>
                <div className="text-gray-200 mt-2 p-3 bg-[#0A0D14] rounded-lg border border-[#1A2230] whitespace-pre-wrap leading-relaxed">
                  {selectedMessage.message}
                </div>
              </div>

              <div className="text-right text-[11px] text-gray-500">
                Received on: {new Date(selectedMessage.created_at).toLocaleString()}
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-[#1C2433]">
              <a
                href={`mailto:${selectedMessage.email}?subject=Ihre Anfrage bei First Class Drive`}
                className="inline-flex items-center gap-1.5 text-xs text-[#DFBA73] hover:underline"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Reply via Email</span>
              </a>

              <button
                onClick={() => setSelectedMessage(null)}
                className="px-4 py-2 rounded-xl bg-[#DFBA73] text-black font-bold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#0F141E] border border-[#222C3E] rounded-2xl shadow-2xl p-6 relative">
            <button
              onClick={() => setDeleteTarget(null)}
              className="absolute top-5 right-5 text-gray-400 hover:text-white p-1 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-white mb-1">Delete Submission</h3>
            <p className="text-xs text-gray-400 mb-4">
              Are you sure you want to permanently remove{" "}
              <span className="text-white font-semibold">{deleteTarget.label}</span>?
            </p>

            <div className="flex justify-end gap-3 pt-3 border-t border-[#1C2433]">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-300 hover:text-white hover:bg-[#182133] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteRecord}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminBookingsWithParams() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  return <AdminBookingsContent key={initialQuery} initialQuery={initialQuery} />;
}

export default function AdminBookingsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-gray-400">
          Loading reservations...
        </div>
      }
    >
      <AdminBookingsWithParams />
    </Suspense>
  );
}
