"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuthStore, DEMO_ROLE_USERS } from "@/lib/store/authStore";
import { UserRole } from "@/lib/validations/auth";
import {
  Lock,
  Mail,
  ShieldCheck,
  Store,
  Bike,
  User,
  ArrowRight,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect") || "/";
  const defaultRole = (searchParams.get("role") as UserRole) || "customer";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState<UserRole>(defaultRole);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loginWithCredentials = useAuthStore((s) => s.loginWithCredentials);
  const switchRole = useAuthStore((s) => s.switchRole);

  // Quick fill helper for existing accounts
  const handleQuickFill = (role: UserRole) => {
    setSelectedRole(role);
    const demo = DEMO_ROLE_USERS[role];
    if (demo) {
      setEmail(demo.email);
      setPassword("Password123!");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await loginWithCredentials(email, password, selectedRole);
      if (!result.success) {
        setError(result.error || "Invalid credentials. Please verify your email and password.");
        setLoading(false);
        return;
      }

      // Route destination based on role
      if (redirectUrl && redirectUrl !== "/") {
        router.push(redirectUrl);
      } else {
        switch (result.user?.role) {
          case "admin":
            router.push("/admin");
            break;
          case "vendor":
            router.push("/vendor");
            break;
          case "courier":
            router.push("/courier");
            break;
          default:
            router.push("/");
            break;
        }
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred during sign-in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      {/* Brand Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link href="/" className="inline-flex items-center gap-2 group mb-4">
          <div className="w-12 h-12 rounded-2xl bg-fresh-600 flex items-center justify-center text-white shadow-lg shadow-fresh-600/30 group-hover:bg-fresh-700 transition-all">
            <span className="text-2xl font-black">🥬</span>
          </div>
          <div className="flex flex-col text-left">
            <span className="text-2xl font-extrabold tracking-tight text-fresh-900 group-hover:text-fresh-600 transition-colors">
              FreshMart
            </span>
            <span className="text-[10px] uppercase font-bold tracking-wider text-fresh-600 leading-none">
              Multi-Vendor Marketplace
            </span>
          </div>
        </Link>
        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Sign In to Your Account
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Access your personalized customer, vendor, admin, or courier portal.
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 sm:px-10 rounded-3xl border border-slate-200/80 shadow-xl shadow-slate-900/5 space-y-6">
          {/* Role Tabs */}
          <div>
            <p className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Select Portal / Role
            </p>
            <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-2xl">
              {[
                { id: "customer", label: "Customer", icon: User },
                { id: "vendor", label: "Vendor", icon: Store },
                { id: "admin", label: "Admin", icon: ShieldCheck },
                { id: "courier", label: "Courier", icon: Bike },
              ].map((r) => {
                const Icon = r.icon;
                const active = selectedRole === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleQuickFill(r.id as UserRole)}
                    className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl text-[11px] font-bold transition-all ${
                      active
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-500 hover:text-slate-900 hover:bg-slate-200/50"
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 mb-1 ${active ? "text-fresh-600" : "text-slate-400"}`} />
                    <span>{r.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick-fill accounts hint pill */}
          <div className="p-3 bg-emerald-50/70 border border-emerald-200/70 rounded-2xl flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-emerald-800 font-semibold">
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Demo {selectedRole.toUpperCase()} Account ready</span>
            </div>
            <button
              type="button"
              onClick={() => handleQuickFill(selectedRole)}
              className="text-[11px] font-bold text-emerald-700 hover:underline bg-white px-2 py-1 rounded-lg border border-emerald-200"
            >
              Autofill
            </button>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2.5 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-bold text-slate-700 mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. customer@freshmart.local"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs font-medium focus:bg-white focus:ring-2 focus:ring-fresh-600 focus:border-transparent outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="login-password" className="block text-xs font-bold text-slate-700">
                  Password
                </label>
                <span className="text-[11px] text-slate-400 font-medium">
                  Default: Password123!
                </span>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-10 py-2.5 text-xs font-medium focus:bg-white focus:ring-2 focus:ring-fresh-600 focus:border-transparent outline-none transition-all"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-fresh-600 hover:bg-fresh-700 active:scale-95 text-white font-bold text-xs shadow-lg shadow-fresh-600/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              {loading ? (
                <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
              ) : (
                <>
                  <span>Sign In to {selectedRole.toUpperCase()}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Account credentials directory helper */}
          <div className="pt-4 border-t border-slate-100">
            <p className="text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
              Registered Accounts Directory:
            </p>
            <div className="space-y-1.5 text-[11px] text-slate-600 bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
              <div className="flex justify-between items-center">
                <span>🛡️ <strong>Admin:</strong> admin@freshmart.local</span>
                <span className="font-mono text-slate-400 text-[10px]">Password123!</span>
              </div>
              <div className="flex justify-between items-center">
                <span>🏬 <strong>Vendor:</strong> vendor1@freshmart.local</span>
                <span className="font-mono text-slate-400 text-[10px]">Password123!</span>
              </div>
              <div className="flex justify-between items-center">
                <span>🛒 <strong>Customer:</strong> customer@freshmart.local</span>
                <span className="font-mono text-slate-400 text-[10px]">Password123!</span>
              </div>
              <div className="flex justify-between items-center">
                <span>🚲 <strong>Courier:</strong> courier@freshmart.local</span>
                <span className="font-mono text-slate-400 text-[10px]">Password123!</span>
              </div>
            </div>
          </div>

          <div className="text-center text-xs text-slate-500 pt-2">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="font-bold text-fresh-600 hover:underline">
              Create New Account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-8 h-8 rounded-full border-3 border-emerald-600 border-t-transparent animate-spin" />
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}
