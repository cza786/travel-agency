"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, Lock, Eye, EyeOff, Loader2 } from "lucide-react";
import { AdminBrandLogo } from "@/components/admin/AdminBrandLogo";
import { loginAdminAction } from "@/app/admin/actions/auth";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const formData = new FormData();
      formData.set("email", email);
      formData.set("password", password);
      const res = await loginAdminAction(formData);

      if (res.success) {
        router.push("/admin");
        router.refresh();
      } else {
        setError(res.error || "Login failed. Please check credentials.");
      }
    } catch {
      setError("An unexpected error occurred during login.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex bg-[#090C12] text-white">
      {/* Left Column: Visual Showcase */}
      <div className="relative hidden lg:flex lg:w-1/2 min-h-screen overflow-hidden items-center justify-center bg-black">
        <Image
          src="/images/about-hero-van.jpg"
          alt="First Class Drive Executive Fleet"
          fill
          priority
          sizes="50vw"
          className="object-cover object-center filter brightness-90 contrast-105"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/70" />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#090C12]" />

        <div className="absolute top-12 left-1/2 -translate-x-1/2 z-10">
          <AdminBrandLogo size="lg" />
        </div>

        <div className="absolute bottom-10 left-12 right-12 z-10 flex items-center justify-between text-xs text-gray-400 border-t border-white/10 pt-4">
          <span>VIP Chauffeur & Transfers Zell am See</span>
          <span>Mercedes-Benz Luxury Fleet</span>
        </div>
      </div>

      {/* Right Column: Login Form */}
      <div className="w-full lg:w-1/2 min-h-screen flex flex-col justify-between p-8 sm:p-12 md:p-16 lg:p-20 xl:p-24 relative">
        <div className="lg:hidden flex justify-center pt-4 pb-8">
          <AdminBrandLogo size="md" />
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-extrabold tracking-tight text-white mb-2">
              Welcome Back
            </h1>
            <p className="text-[#9CA3AF] text-sm">
              Sign in to your admin account
            </p>
          </div>

          {error && (
            <div className="mb-6 p-3.5 rounded-xl bg-red-950/50 border border-red-800/60 text-red-200 text-sm flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address"
                  className="w-full bg-[#111622] border border-[#21293B] focus:border-[#DFBA73] focus:ring-1 focus:ring-[#DFBA73] rounded-xl pl-11 pr-4 py-3.5 text-sm text-white placeholder:text-gray-500 transition-colors outline-none"
                />
              </div>
            </div>

            <div>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full bg-[#111622] border border-[#21293B] focus:border-[#DFBA73] focus:ring-1 focus:ring-[#DFBA73] rounded-xl pl-11 pr-11 py-3.5 text-sm text-white placeholder:text-gray-500 transition-colors outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end text-xs pt-1">
              <button
                type="button"
                onClick={() => setForgotModalOpen(true)}
                className="text-[#DFBA73] hover:text-[#EFCA83] hover:underline font-medium transition-colors cursor-pointer"
              >
                Need Help Signing In?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full cursor-pointer bg-gradient-to-r from-[#DFBA73] via-[#D5AC5E] to-[#B88E3E] text-[#0A0D14] font-bold text-sm py-3.5 px-6 rounded-xl shadow-lg shadow-amber-950/25 hover:brightness-105 active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-70 mt-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-black" />
                  <span>Signing in...</span>
                </>
              ) : (
                "Sign In"
              )}
            </button>

            <div className="text-center text-xs text-gray-400 pt-3">
              Return to{" "}
              <Link href="/" className="text-[#DFBA73] hover:underline font-medium">
                Customer Website
              </Link>
            </div>
          </form>
        </div>

        <div className="text-center text-xs text-gray-500 py-4">
          © {new Date().getFullYear()} First Class Drive. All rights reserved.
        </div>
      </div>

      {forgotModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#0F141E] border border-[#222C3E] rounded-2xl shadow-2xl p-6 relative">
            <button
              onClick={() => setForgotModalOpen(false)}
              className="absolute top-5 right-5 text-gray-400 hover:text-white p-1"
            >
              ✕
            </button>

            <h3 className="text-lg font-bold text-white mb-2">Admin Access Recovery</h3>
            <p className="text-xs text-gray-300 leading-relaxed mb-4">
              Admin credentials are managed via your Supabase Auth account or server environment
              variables (<code className="text-[#DFBA73]">ADMIN_EMAIL</code> /{" "}
              <code className="text-[#DFBA73]">ADMIN_PASSWORD</code>). Contact your system
              administrator to update or reset credentials.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setForgotModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#DFBA73] text-black font-bold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
