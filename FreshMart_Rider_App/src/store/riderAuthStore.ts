import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "../lib/supabase";
import type { RiderDelivery, RiderProfile } from "../types";

const STORAGE_KEY = "freshmart_rider_session_v1";

const DEMO_RIDER: RiderProfile = {
  id: "44444444-4444-4444-4444-444444444444",
  fullName: "Devon Brooks",
  email: "courier@freshmart.local",
  phone: "+1 (718) 555-0194",
  vehicle: "Eco E-Bike",
  equipment: "Thermal Cold-Chain Box (40L)",
  isOnline: true,
  status: "active",
};

interface RiderAuthState {
  rider: RiderProfile | null;
  activeDeliveries: RiderDelivery[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  setProfile: (partial: Partial<RiderProfile>) => void;
  setActiveDeliveries: (list: RiderDelivery[]) => void;
  logout: () => Promise<void>;
}

export const useRiderAuthStore = create<RiderAuthState>((set, get) => ({
  rider: null,
  activeDeliveries: [],
  hydrated: false,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as RiderProfile;
        if (parsed?.id) {
          set({ rider: parsed, hydrated: true });
          return;
        }
      }
    } catch {
      // ignore storage read error
    }
    set({ hydrated: true });
  },

  login: async (emailInput: string, password: string) => {
    const email = emailInput.trim().toLowerCase();
    if (!email || !password) {
      return { success: false, error: "Please enter your email and password." };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });

      if (!error && data.user) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("id, role, full_name, email, phone, vehicle, equipment, is_online, status")
          .eq("id", data.user.id)
          .maybeSingle();

        if (prof && prof.role !== "courier" && prof.role !== "admin") {
          await supabase.auth.signOut();
          return {
            success: false,
            error: "This account is not registered as a FreshMart Rider.",
          };
        }

        const riderProfile: RiderProfile = {
          id: data.user.id,
          fullName: prof?.full_name || data.user.user_metadata?.full_name || "FreshMart Rider",
          email: prof?.email || data.user.email || email,
          phone: prof?.phone || "",
          vehicle: prof?.vehicle || "Eco E-Bike",
          equipment: prof?.equipment || "Thermal Cold-Chain Box (40L)",
          isOnline: Boolean(prof?.is_online ?? true),
          status: prof?.status || "active",
        };

        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(riderProfile));
        set({ rider: riderProfile });
        return { success: true };
      }

      // Demo courier fallback so local testing always works smoothly
      if (
        email === "courier@freshmart.local" &&
        (password === "Password123!" || password === "FreshMart2026!")
      ) {
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(DEMO_RIDER));
        set({ rider: DEMO_RIDER });
        return { success: true };
      }

      return {
        success: false,
        error: error?.message || "Invalid rider credentials. Please check and try again.",
      };
    } catch (err: any) {
      if (
        email === "courier@freshmart.local" &&
        (password === "Password123!" || password === "FreshMart2026!")
      ) {
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(DEMO_RIDER));
        set({ rider: DEMO_RIDER });
        return { success: true };
      }
      return { success: false, error: err?.message || "Sign in failed." };
    }
  },

  setProfile: (partial) => {
    const current = get().rider;
    if (!current) return;
    const updated = { ...current, ...partial };
    set({ rider: updated });
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated)).catch(() => {});
  },

  setActiveDeliveries: (list) => {
    set({ activeDeliveries: list });
  },

  logout: async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore
    }
    await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
    set({ rider: null, activeDeliveries: [] });
  },
}));
