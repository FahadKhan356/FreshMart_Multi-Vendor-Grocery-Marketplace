import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { UserRole } from "@/lib/validations/auth";
import { useCartStore } from "./cartStore";

export type { UserRole };

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  phone?: string;
  storeId?: string;
  storeName?: string;
}

export const DEMO_ROLE_USERS: Record<UserRole, AuthUser> = {
  customer: {
    id: "00000000-0000-0000-0000-000000000001",
    email: "customer@freshmart.local",
    fullName: "Sarah Jenkins",
    role: "customer",
    phone: "(555) 234-8901",
  },
  vendor: {
    id: "11111111-1111-1111-1111-111111111111",
    email: "vendor1@freshmart.local",
    fullName: "GreenField Organic Market",
    role: "vendor",
    phone: "(555) 441-9920",
    storeId: "a1111111-1111-1111-1111-111111111111",
    storeName: "GreenField Organic Market",
  },
  admin: {
    id: "33333333-3333-3333-3333-333333333333",
    email: "admin@freshmart.local",
    fullName: "Super Admin",
    role: "admin",
    phone: "(555) 100-0001",
  },
  courier: {
    id: "44444444-4444-4444-4444-444444444444",
    email: "courier@freshmart.local",
    fullName: "Marcus Vance",
    role: "courier",
    phone: "(555) 782-3490",
  },
};

interface AuthStore {
  user: AuthUser | null;
  setUser: (user: AuthUser | null) => void;
  switchRole: (role: UserRole) => void;
  loginWithCredentials: (
    email: string,
    password: string,
    roleHint?: UserRole
  ) => Promise<{ success: boolean; user?: AuthUser; error?: string }>;
  registerUser: (payload: {
    fullName: string;
    email: string;
    password: string;
    role: UserRole;
    phone?: string;
    storeName?: string;
  }) => Promise<{ success: boolean; user?: AuthUser; error?: string }>;
  logout: () => void;
}

function setRoleCookies(user: AuthUser | null) {
  if (typeof document === "undefined") return;
  if (!user) {
    document.cookie = "freshmart_role=; path=/; max-age=0";
    document.cookie = "freshmart_uid=; path=/; max-age=0";
  } else {
    document.cookie = `freshmart_role=${user.role}; path=/; max-age=604800`;
    document.cookie = `freshmart_uid=${user.id}; path=/; max-age=604800`;
  }
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,

      setUser: (user) => {
        setRoleCookies(user);
        set({ user });
      },

      switchRole: (role) => {
        const targetUser = DEMO_ROLE_USERS[role];
        setRoleCookies(targetUser);
        set({ user: targetUser });
      },

      loginWithCredentials: async (email, password, roleHint) => {
        const normalizedEmail = email.trim().toLowerCase();
        
        // 1. Check matching demo/seeded accounts
        const foundRole = (Object.keys(DEMO_ROLE_USERS) as UserRole[]).find((r) => {
          return DEMO_ROLE_USERS[r].email.toLowerCase() === normalizedEmail;
        });

        if (foundRole) {
          const authUser = DEMO_ROLE_USERS[foundRole];
          setRoleCookies(authUser);
          set({ user: authUser });
          return { success: true, user: authUser };
        }

        // 2. Allow roleHint login if valid email provided
        if (roleHint && DEMO_ROLE_USERS[roleHint]) {
          const baseUser = DEMO_ROLE_USERS[roleHint];
          const customUser: AuthUser = {
            ...baseUser,
            email: normalizedEmail,
          };
          setRoleCookies(customUser);
          set({ user: customUser });
          return { success: true, user: customUser };
        }

        return {
          success: false,
          error: "Account not found. Please use a registered account or select the role.",
        };
      },

      registerUser: async (payload) => {
        const id = `usr-${Date.now()}`;
        const newUser: AuthUser = {
          id,
          email: payload.email.trim().toLowerCase(),
          fullName: payload.fullName.trim(),
          role: payload.role,
          phone: payload.phone || "(555) 000-0000",
          storeName: payload.storeName,
          storeId: payload.role === "vendor" ? `store-${Date.now()}` : undefined,
        };

        setRoleCookies(newUser);
        set({ user: newUser });
        return { success: true, user: newUser };
      },

      logout: () => {
        setRoleCookies(null);
        if (typeof window !== "undefined") {
          try {
            localStorage.removeItem("freshmart_cart_storage");
            localStorage.removeItem("freshmart_cart_storage_v2");
            localStorage.removeItem("freshmart_cart_storage_v3");
          } catch {}
        }
        try {
          useCartStore.getState().clearCart();
        } catch {}
        set({ user: null });
      },
    }),
    {
      name: "freshmart_auth_session_v2",
      storage: createJSONStorage(() =>
        typeof window !== "undefined"
          ? localStorage
          : {
              getItem: () => null,
              setItem: () => null,
              removeItem: () => null,
            }
      ),
    }
  )
);
