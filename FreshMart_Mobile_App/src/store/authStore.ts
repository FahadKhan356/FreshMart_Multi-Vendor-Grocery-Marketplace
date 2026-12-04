import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AuthUser } from "../types";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { useCartStore } from "./cartStore";

export const DEMO_CUSTOMER_USER: AuthUser = {
  id: "00000000-0000-0000-0000-000000000001",
  email: "customer@freshmart.local",
  fullName: "Sarah Jenkins",
  role: "customer",
  phone: "(555) 234-8901",
};

interface AuthStore {
  user: AuthUser | null;
  selectedAddressText: string;
  setSelectedAddressText: (addr: string) => void;
  loginWithCredentials: (
    email: string,
    password: string
  ) => Promise<{ success: boolean; user?: AuthUser; error?: string }>;
  registerCustomer: (payload: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
  }) => Promise<{ success: boolean; user?: AuthUser; error?: string }>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      selectedAddressText: "Select delivery address",

      setSelectedAddressText: (selectedAddressText) => set({ selectedAddressText }),

      loginWithCredentials: async (email, password) => {
        const normalizedEmail = email.trim().toLowerCase();
        if (!normalizedEmail || !password) {
          return { success: false, error: "Please enter both email and password." };
        }

        // Demo customer credential check (matches web app)
        if (
          normalizedEmail === DEMO_CUSTOMER_USER.email &&
          (password === "Password123!" || password === "FreshMart2026!")
        ) {
          set({ user: DEMO_CUSTOMER_USER });
          return { success: true, user: DEMO_CUSTOMER_USER };
        }

        // Real Supabase Auth
        if (isSupabaseConfigured) {
          try {
            const { data, error } = await supabase.auth.signInWithPassword({
              email: normalizedEmail,
              password,
            });
            if (error) {
              return { success: false, error: error.message };
            }
            if (data.user) {
              const { data: profile } = await supabase
                .from("profiles")
                .select("full_name, phone, role")
                .eq("id", data.user.id)
                .maybeSingle();

              const authUser: AuthUser = {
                id: data.user.id,
                email: data.user.email || normalizedEmail,
                fullName:
                  profile?.full_name ||
                  data.user.user_metadata?.full_name ||
                  normalizedEmail.split("@")[0],
                role: "customer",
                phone: profile?.phone || undefined,
              };
              set({ user: authUser });
              return { success: true, user: authUser };
            }
          } catch (err: any) {
            return { success: false, error: err?.message || "Failed to connect to authentication server." };
          }
        }

        return {
          success: false,
          error: "Invalid email or password. Use customer@freshmart.local / Password123! or create a new account.",
        };
      },

      registerCustomer: async ({ fullName, email, password, phone }) => {
        const normalizedEmail = email.trim().toLowerCase();
        if (!fullName.trim() || !normalizedEmail || password.length < 6) {
          return { success: false, error: "Please provide your name, valid email, and a password (min 6 chars)." };
        }

        if (isSupabaseConfigured) {
          try {
            const { data, error } = await supabase.auth.signUp({
              email: normalizedEmail,
              password,
              options: {
                data: {
                  full_name: fullName.trim(),
                  role: "customer",
                  phone: phone?.trim() || "",
                },
              },
            });

            if (!error && data.user) {
              // Ensure profile row exists
              await supabase.from("profiles").upsert({
                id: data.user.id,
                role: "customer",
                full_name: fullName.trim(),
                email: normalizedEmail,
                phone: phone?.trim() || null,
              });

              const authUser: AuthUser = {
                id: data.user.id,
                email: normalizedEmail,
                fullName: fullName.trim(),
                role: "customer",
                phone: phone?.trim(),
              };
              set({ user: authUser });
              return { success: true, user: authUser };
            }
            if (error) {
              return { success: false, error: error.message };
            }
          } catch {
            // Fall through to local session if offline
          }
        }

        const localUser: AuthUser = {
          id: `00000000-0000-4000-8000-${Date.now().toString().slice(-12).padStart(12, "0")}`,
          email: normalizedEmail,
          fullName: fullName.trim(),
          role: "customer",
          phone: phone?.trim(),
        };
        set({ user: localUser });
        return { success: true, user: localUser };
      },

      logout: async () => {
        if (isSupabaseConfigured) {
          try {
            await supabase.auth.signOut();
          } catch {}
        }
        useCartStore.getState().clearCart();
        set({ user: null, selectedAddressText: "Select delivery address" });
      },
    }),
    {
      name: "freshmart_mobile_auth_v1",
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
