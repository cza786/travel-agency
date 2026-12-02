"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Plane,
  Car,
  Mountain,
  Briefcase,
  Users,
  Bike,
  Plus,
  Pencil,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  Check,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import {
  PricingEntry,
  DEFAULT_PRICES,
  getLivePrices,
  updateLivePrice,
  deleteLivePrice,
} from "@/lib/pricing";

const ITEMS_PER_PAGE = 15;

function parsePriceNumber(raw: string): number {
  const cleaned = raw.replace(/[^0-9.,]/g, "");
  if (!cleaned) return 0;
  // Handle European formats like "1.200" or "€ 8,80"
  if (cleaned.includes(",") && cleaned.includes(".")) {
    return parseFloat(cleaned.replace(/\./g, "").replace(",", ".")) || 0;
  }
  if (cleaned.includes(",")) {
    return parseFloat(cleaned.replace(",", ".")) || 0;
  }
  // Single dot with 3 trailing digits like "1.200" -> 1200
  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    return parseFloat(cleaned.replace(/\./g, "")) || 0;
  }
  return parseFloat(cleaned) || 0;
}

export default function AdminPricingPage() {
  const [prices, setPrices] = useState<PricingEntry[]>(DEFAULT_PRICES);
  const [activeTab, setActiveTab] = useState<
    "all" | "service" | "fixed_route" | "airport_route" | "km_rate" | "taximeter"
  >("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PricingEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PricingEntry | null>(null);

  const [formService, setFormService] = useState("");
  const [formPrice, setFormPrice] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formCategory, setFormCategory] = useState<PricingEntry["category"]>("service");
  const [formStatus, setFormStatus] = useState<"Active" | "Inactive">("Active");
  const [formIcon, setFormIcon] = useState<PricingEntry["iconType"]>("car");

  const loadData = useCallback(async () => {
    try {
      const data = await getLivePrices();
      setPrices(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 0);

    const handleSync = (e: Event) => {
      const customEvent = e as CustomEvent<PricingEntry[]>;
      if (customEvent.detail) {
        setPrices(customEvent.detail);
      }
    };
    window.addEventListener("fcd_pricing_updated", handleSync);
    return () => {
      clearTimeout(t);
      window.removeEventListener("fcd_pricing_updated", handleSync);
    };
  }, [loadData]);

  const openAddModal = () => {
    setEditingItem(null);
    setFormService("");
    setFormPrice("");
    setFormDescription("");
    setFormCategory(activeTab === "all" ? "service" : activeTab);
    setFormStatus("Active");
    setFormIcon("car");
    setErrorNotice(null);
    setModalOpen(true);
  };

  const openEditModal = (item: PricingEntry) => {
    setEditingItem(item);
    setFormService(item.service);
    setFormPrice(item.price);
    setFormDescription(item.description || "");
    setFormCategory(item.category);
    setFormStatus(item.status);
    setFormIcon(item.iconType);
    setErrorNotice(null);
    setModalOpen(true);
  };

  const confirmDeleteAction = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    setErrorNotice(null);
    const res = await deleteLivePrice(deleteTarget.id);
    setSaving(false);

    if (!res.success) {
      setErrorNotice(res.error || "Failed to delete price from database.");
      setDeleteTarget(null);
      return;
    }

    if (res.prices) {
      setPrices(res.prices);
    } else {
      setPrices((prev) => prev.filter((p) => p.id !== deleteTarget.id));
    }
    setSuccessNotice(`Tariff for "${deleteTarget.service}" deleted and synced to customer site.`);
    setDeleteTarget(null);
    setTimeout(() => setSuccessNotice(null), 3500);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorNotice(null);

    const numeric = parsePriceNumber(formPrice);
    const entryToSave: PricingEntry = {
      id: editingItem ? editingItem.id : `${formCategory.slice(0, 3)}-${Date.now()}`,
      service: formService.trim(),
      price: formPrice.trim(),
      numericPrice: numeric,
      category: formCategory,
      status: formStatus,
      iconType: formIcon,
      unit: formCategory === "km_rate" ? "€ / km" : undefined,
      description: formDescription.trim() || undefined,
    };

    const res = await updateLivePrice(entryToSave);
    setSaving(false);

    if (!res.success) {
      setErrorNotice(res.error || "Failed to save price to database.");
      return;
    }

    if (res.prices) {
      setPrices(res.prices);
    }
    setModalOpen(false);
    setSuccessNotice(`Price for "${entryToSave.service}" updated to ${entryToSave.price} and synced live to website!`);
    setTimeout(() => setSuccessNotice(null), 4000);
  };

  const renderIcon = (type: PricingEntry["iconType"]) => {
    switch (type) {
      case "plane":
        return <Plane className="w-4 h-4 text-gray-300" />;
      case "car":
        return <Car className="w-4 h-4 text-gray-300" />;
      case "mountain":
        return <Mountain className="w-4 h-4 text-gray-300" />;
      case "briefcase":
        return <Briefcase className="w-4 h-4 text-gray-300" />;
      case "users":
        return <Users className="w-4 h-4 text-gray-300" />;
      case "bike":
        return <Bike className="w-4 h-4 text-gray-300" />;
    }
  };

  const filteredPrices = prices.filter((p) => {
    if (activeTab === "all") return true;
    return p.category === activeTab;
  });

  const totalPages = Math.max(1, Math.ceil(filteredPrices.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedPrices = filteredPrices.slice(startIdx, startIdx + ITEMS_PER_PAGE);

  return (
    <div className="space-y-7">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Pricing Management
          </h1>
          <p className="text-xs sm:text-sm text-[#9CA3AF] mt-1">
            Manage your service prices · Synced in real time to all website pages
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              setLoading(true);
              void loadData();
            }}
            title="Refresh prices from database"
            className="p-2.5 rounded-xl bg-[#131926] border border-[#212B3D] text-gray-300 hover:text-white hover:bg-[#1A2233] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#DFBA73]" : ""}`} />
          </button>

          <button
            onClick={openAddModal}
            className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#DFBA73] via-[#D5AC5E] to-[#B88E3E] text-[#0A0D14] font-bold text-xs sm:text-sm shadow-md hover:brightness-105 active:scale-[0.99] transition-all select-none"
          >
            <Plus className="w-4 h-4 text-black stroke-[3]" />
            <span>Add New Price</span>
          </button>
        </div>
      </div>

      {successNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-800/60 text-emerald-200 text-xs flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successNotice}</span>
        </div>
      )}

      {errorNotice && (
        <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-800/60 text-red-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{errorNotice}</span>
        </div>
      )}

      {/* Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 select-none">
        {[
          { key: "all", label: "All Prices" },
          { key: "service", label: "General Services" },
          { key: "fixed_route", label: "Main Fixed Routes" },
          { key: "airport_route", label: "Airport Routes" },
          { key: "km_rate", label: "Kilometer Tariffs" },
          { key: "taximeter", label: "Taximeter Tariffs" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              setActiveTab(tab.key as typeof activeTab);
              setCurrentPage(1);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
              activeTab === tab.key
                ? "bg-[#DFBA73] text-black shadow-sm"
                : "bg-[#0D121B] border border-[#1C2433] text-gray-400 hover:text-white hover:bg-[#141B26]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Pricing Table Card */}
      <div className="bg-[#0D121B] border border-[#1C2433] rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1A2230] text-[12px] font-semibold text-[#8E97A6] uppercase tracking-wider bg-[#0B0F17]">
                <th className="py-4 px-6">Service / Route</th>
                <th className="py-4 px-6">Category</th>
                <th className="py-4 px-6">Price</th>
                <th className="py-4 px-6">Status</th>
                <th className="py-4 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#161D29] text-xs sm:text-sm text-gray-200">
              {paginatedPrices.map((item) => (
                <tr key={item.id} className="hover:bg-[#111723] transition-colors">
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3.5">
                      <div className="w-9 h-9 rounded-xl bg-[#161D2A] border border-[#232D3F] flex items-center justify-center shrink-0">
                        {renderIcon(item.iconType)}
                      </div>
                      <div>
                        <span className="font-semibold text-white block">{item.service}</span>
                        {item.description && (
                          <span className="text-[11px] text-gray-400 block">{item.description}</span>
                        )}
                        <span className="text-[10px] text-gray-500 font-mono">ID: {item.id}</span>
                      </div>
                    </div>
                  </td>

                  <td className="py-4 px-6 text-xs text-gray-400 capitalize">
                    {item.category.replace("_", " ")}
                  </td>

                  <td className="py-4 px-6 font-semibold text-[#DFBA73]">{item.price}</td>

                  <td className="py-4 px-6">
                    {item.status === "Active" ? (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#0D2818] text-[#34D399] border border-[#059669]/30">
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#2D1214] text-[#F87171] border border-[#DC2626]/30">
                        Inactive
                      </span>
                    )}
                  </td>

                  <td className="py-4 px-6 text-right">
                    <div className="inline-flex items-center gap-3">
                      <button
                        onClick={() => openEditModal(item)}
                        title="Edit price"
                        className="text-[#DFBA73] hover:text-[#EFCA83] transition-colors cursor-pointer p-1"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(item)}
                        title="Delete price"
                        className="text-[#EF4444] hover:text-[#F87171] transition-colors cursor-pointer p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredPrices.length === 0 && (
          <div className="py-12 text-center text-gray-500 text-xs">
            No pricing entries in this category.
          </div>
        )}

        <div className="flex items-center justify-between px-6 py-4 border-t border-[#1A2230] text-xs text-gray-400 bg-[#0A0E16]">
          <span>
            Showing {filteredPrices.length === 0 ? 0 : startIdx + 1}–
            {Math.min(startIdx + ITEMS_PER_PAGE, filteredPrices.length)} of {filteredPrices.length} items
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="w-7 h-7 rounded-lg bg-[#121824] border border-[#222C3E] flex items-center justify-center text-gray-400 hover:text-white disabled:text-gray-600 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                onClick={() => setCurrentPage(pageNum)}
                className={`w-7 h-7 rounded-lg font-bold flex items-center justify-center cursor-pointer ${
                  safePage === pageNum
                    ? "bg-[#DFBA73] text-black shadow-sm"
                    : "bg-[#121824] border border-[#222C3E] text-gray-400 hover:text-white"
                }`}
              >
                {pageNum}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="w-7 h-7 rounded-lg bg-[#121824] border border-[#222C3E] flex items-center justify-center text-gray-400 hover:text-white disabled:text-gray-600 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Modal for Add / Edit Price */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-[#0F141E] border border-[#222C3E] rounded-2xl shadow-2xl p-6 relative">
            <button
              onClick={() => setModalOpen(false)}
              className="absolute top-5 right-5 text-gray-400 hover:text-white p-1 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-white mb-1">
              {editingItem ? "Edit Service Price" : "Add New Price Entry"}
            </h3>
            <p className="text-xs text-gray-400 mb-5">
              Updates will automatically sync across all website pages
            </p>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Service / Route Name
                </label>
                <input
                  type="text"
                  required
                  value={formService}
                  onChange={(e) => setFormService(e.target.value)}
                  placeholder="e.g. Salzburg Flughafen → Zell am See"
                  className="w-full bg-[#131926] border border-[#222C3E] focus:border-[#DFBA73] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-gray-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Price String
                  </label>
                  <input
                    type="text"
                    required
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    placeholder="250 € or € 80.00"
                    className="w-full bg-[#131926] border border-[#222C3E] focus:border-[#DFBA73] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-gray-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) =>
                      setFormCategory(e.target.value as PricingEntry["category"])
                    }
                    className="w-full bg-[#131926] border border-[#222C3E] focus:border-[#DFBA73] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white outline-none cursor-pointer"
                  >
                    <option value="service">General Service</option>
                    <option value="fixed_route">Main Fixed Route</option>
                    <option value="airport_route">Airport Route</option>
                    <option value="km_rate">Kilometer Rate</option>
                    <option value="taximeter">Taximeter Tariff</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Description / Note (Optional)
                </label>
                <input
                  type="text"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="e.g. je begonnene 97,78 m or distance note"
                  className="w-full bg-[#131926] border border-[#222C3E] focus:border-[#DFBA73] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-gray-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Status
                </label>
                <select
                  value={formStatus}
                  onChange={(e) =>
                    setFormStatus(e.target.value as "Active" | "Inactive")
                  }
                  className="w-full bg-[#131926] border border-[#222C3E] focus:border-[#DFBA73] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white outline-none cursor-pointer"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Service Icon
                </label>
                <div className="grid grid-cols-6 gap-2">
                  {(
                    ["plane", "car", "mountain", "briefcase", "users", "bike"] as PricingEntry["iconType"][]
                  ).map((iconKey) => (
                    <button
                      key={iconKey}
                      type="button"
                      onClick={() => setFormIcon(iconKey)}
                      className={`p-2.5 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                        formIcon === iconKey
                          ? "bg-[#DFBA73] text-black border-[#DFBA73]"
                          : "bg-[#131926] border-[#222C3E] text-gray-400 hover:text-white"
                      }`}
                    >
                      {renderIcon(iconKey)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#1C2433]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-gray-300 hover:text-white hover:bg-[#182133] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="cursor-pointer px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#DFBA73] via-[#D5AC5E] to-[#B88E3E] text-[#0A0D14] font-bold text-xs shadow-md hover:brightness-105 active:scale-[0.99] transition-all disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save & Sync Price"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-[#0F141E] border border-[#222C3E] rounded-2xl shadow-2xl p-6 relative">
            <button
              onClick={() => setDeleteTarget(null)}
              className="absolute top-5 right-5 text-gray-400 hover:text-white p-1 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3.5 mb-3">
              <div className="w-11 h-11 rounded-2xl bg-red-950/50 border border-red-800/60 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Delete Price Tariff</h3>
                <p className="text-xs text-gray-400">Confirm permanent tariff removal</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#141B26] border border-[#20293B] my-4 space-y-1">
              <p className="text-xs text-gray-400">Target Service / Route:</p>
              <p className="text-sm font-bold text-white">{deleteTarget.service}</p>
              <p className="text-xs font-semibold text-[#DFBA73] mt-1">
                Current Price: {deleteTarget.price}
              </p>
            </div>

            <p className="text-xs text-gray-400 leading-relaxed mb-5">
              Are you sure you want to delete this price tariff? This will immediately remove it
              from all website calculators and route listings.
            </p>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#1C2433]">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-gray-300 hover:text-white hover:bg-[#182133] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={confirmDeleteAction}
                className="cursor-pointer px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-lg shadow-red-950/40 active:scale-[0.99] transition-all flex items-center gap-2 disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                <span>{saving ? "Deleting..." : "Confirm Delete"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
