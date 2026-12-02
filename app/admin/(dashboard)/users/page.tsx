"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  UserPlus,
  Shield,
  Mail,
  Phone,
  X,
  Check,
  Trash2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  status: "Active" | "Pending" | "Inactive";
  phone: string;
}

function getInitials(name: string, email: string): string {
  const src = (name || email || "TM").trim();
  const parts = src.split(/\s+/);
  return (
    parts
      .map((n) => n[0])
      .join("")
      .substring(0, 2)
      .toUpperCase() || "TM"
  );
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<TeamMember[]>([]);
  const [currentAdmin, setCurrentAdmin] = useState<{
    name: string;
    email: string;
    role: string;
  } | null>(null);
  const [tableAvailable, setTableAvailable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TeamMember | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formRole, setFormRole] = useState("Operations Manager");

  const loadUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        members?: TeamMember[];
        tableAvailable?: boolean;
        currentAdmin?: { name: string; email: string; role: string };
      };
      setUsers(data.members ?? []);
      setTableAvailable(data.tableAvailable !== false);
      if (data.currentAdmin) setCurrentAdmin(data.currentAdmin);
      setErrorBanner(null);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to load team members.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadUsers();
    }, 0);
    return () => clearTimeout(t);
  }, [loadUsers]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorBanner(null);

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formName.trim(),
          email: formEmail.trim(),
          phone: formPhone.trim(),
          role: formRole,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        member?: TeamMember;
        error?: string;
      };
      if (!res.ok || !json.member) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }

      setUsers((prev) => [...prev, json.member!]);
      setModalOpen(false);
      setSuccessBanner(`${json.member.name} added to team directory.`);
      setTimeout(() => setSuccessBanner(null), 4000);

      setFormName("");
      setFormEmail("");
      setFormPhone("");
      setFormRole("Operations Manager");
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to add team member.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteMember = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    setErrorBanner(null);

    try {
      const res = await fetch(
        `/api/admin/users?id=${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }
      setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
      setSuccessBanner(`${deleteTarget.name} has been removed.`);
      setDeleteTarget(null);
      setTimeout(() => setSuccessBanner(null), 3000);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to remove team member.");
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-7">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Users & Team
          </h1>
          <p className="text-xs sm:text-sm text-[#9CA3AF] mt-1">
            Manage dispatchers, chauffeurs, and portal administrators
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadUsers();
            }}
            className="p-2.5 rounded-xl bg-[#131926] border border-[#212B3D] text-gray-300 hover:text-white hover:bg-[#1A2233] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#DFBA73]" : ""}`} />
          </button>

          <button
            onClick={() => setModalOpen(true)}
            className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#DFBA73] via-[#D5AC5E] to-[#B88E3E] text-[#0A0D14] font-bold text-xs sm:text-sm shadow-md hover:brightness-105 active:scale-[0.99] transition-all select-none"
          >
            <UserPlus className="w-4 h-4 text-black stroke-[3]" />
            <span>Add Team Member</span>
          </button>
        </div>
      </div>

      {successBanner && (
        <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-800/60 text-emerald-200 text-xs flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successBanner}</span>
        </div>
      )}

      {errorBanner && (
        <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-800/60 text-red-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {!tableAvailable && (
        <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-800/50 text-amber-200 text-xs">
          Database table <code className="font-mono">public.admin_users</code> is not initialized yet. Run{" "}
          <code className="font-mono">supabase/schema.sql</code> or configure <code className="font-mono">DATABASE_URL</code> to persist team members.
        </div>
      )}

      {/* Active Session Admin Card */}
      {currentAdmin && (
        <div className="bg-[#0D121B] border border-[#DFBA73]/30 rounded-2xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#DFBA73] to-[#99732B] text-black font-bold text-xs flex items-center justify-center shrink-0">
              {getInitials(currentAdmin.name, currentAdmin.email)}
            </div>
            <div>
              <p className="text-xs sm:text-sm font-semibold text-white">
                {currentAdmin.name} (Current Session)
              </p>
              <p className="text-[11px] text-gray-400">{currentAdmin.email}</p>
            </div>
          </div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#0D2818] text-[#34D399] border border-[#059669]/30 capitalize">
            {currentAdmin.role}
          </span>
        </div>
      )}

      {/* Users Table Card */}
      <div className="bg-[#0D121B] border border-[#1C2433] rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1A2230] text-[12px] font-semibold text-[#8E97A6] uppercase tracking-wider bg-[#0B0F17]">
                <th className="py-4 px-6">Member</th>
                <th className="py-4 px-6">Role</th>
                <th className="py-4 px-6">Phone</th>
                <th className="py-4 px-6">Status</th>
                <th className="py-4 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#161D29] text-xs sm:text-sm text-gray-200">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-[#111723] transition-colors">
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#DFBA73] to-[#99732B] text-black font-bold text-xs flex items-center justify-center shrink-0">
                        {getInitials(u.name, u.email)}
                      </div>
                      <div>
                        <p className="font-semibold text-white">{u.name}</p>
                        <p className="text-[11px] text-gray-400">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-6 font-medium text-gray-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-[#DFBA73]" />
                      {u.role}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-gray-400">{u.phone || "—"}</td>
                  <td className="py-4 px-6">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#0D2818] text-[#34D399] border border-[#059669]/30">
                      {u.status}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-right">
                    <button
                      onClick={() => setDeleteTarget(u)}
                      title="Remove member"
                      className="text-gray-400 hover:text-red-400 p-1 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {users.length === 0 && (
          <div className="py-12 text-center text-gray-500 text-xs">
            {loading
              ? "Loading team directory..."
              : "No additional team members added yet. Use 'Add Team Member' to register dispatchers or chauffeurs."}
          </div>
        )}
      </div>

      {/* Add Member Modal Dialog */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-[#0F141E] border border-[#222C3E] rounded-2xl shadow-2xl p-6 relative">
            <button
              onClick={() => setModalOpen(false)}
              className="absolute top-5 right-5 text-gray-400 hover:text-white p-1 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-xl bg-[#241B0E] border border-[#DFBA73]/30 flex items-center justify-center">
                <UserPlus className="w-5 h-5 text-[#DFBA73]" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Add Team Member</h3>
                <p className="text-xs text-gray-400">
                  Register a dispatcher, chauffeur, or admin contact
                </p>
              </div>
            </div>

            <form onSubmit={handleAddMember} className="space-y-4 mt-5">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full bg-[#131926] border border-[#222C3E] focus:border-[#DFBA73] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-gray-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Work Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="email"
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="name@taxizell.at"
                    className="w-full bg-[#131926] border border-[#222C3E] focus:border-[#DFBA73] rounded-xl pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-gray-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="tel"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+43 660 ..."
                    className="w-full bg-[#131926] border border-[#222C3E] focus:border-[#DFBA73] rounded-xl pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-gray-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Role & Permissions
                </label>
                <select
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value)}
                  className="w-full bg-[#131926] border border-[#222C3E] focus:border-[#DFBA73] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white outline-none cursor-pointer"
                >
                  <option value="Super Admin">Super Admin (Full Portal Control)</option>
                  <option value="Operations Manager">Operations Manager (Bookings & Pricing)</option>
                  <option value="Lead Dispatcher">Lead Dispatcher (Bookings Dispatch)</option>
                  <option value="Billing & Invoicing">Billing & Invoicing (Financial Records)</option>
                  <option value="Chauffeur Driver">Chauffeur Driver (Trip View Only)</option>
                </select>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#1C2433]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-gray-300 hover:text-white hover:bg-[#182133] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="cursor-pointer px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#DFBA73] via-[#D5AC5E] to-[#B88E3E] text-[#0A0D14] font-bold text-xs shadow-md hover:brightness-105 active:scale-[0.99] transition-all disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Add Member"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Member Confirmation Modal */}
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
                <h3 className="text-lg font-bold text-white">Remove Team Member</h3>
                <p className="text-xs text-gray-400">Confirm permanent removal</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#141B26] border border-[#20293B] my-4 space-y-1">
              <p className="text-sm font-bold text-white">{deleteTarget.name}</p>
              <p className="text-xs text-gray-400">{deleteTarget.email}</p>
              <p className="text-xs text-[#DFBA73] font-semibold mt-1">
                Role: {deleteTarget.role}
              </p>
            </div>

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
                onClick={confirmDeleteMember}
                className="cursor-pointer px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-lg shadow-red-950/40 active:scale-[0.99] transition-all flex items-center gap-2 disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                <span>{saving ? "Removing..." : "Confirm Removal"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
