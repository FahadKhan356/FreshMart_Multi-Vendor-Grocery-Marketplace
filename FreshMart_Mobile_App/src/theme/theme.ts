export const COLORS = {
  fresh: {
    50: "#f0fdf4",
    100: "#dcfce7",
    200: "#bbf7d0",
    300: "#86efac",
    400: "#4ade80",
    500: "#22c55e",
    600: "#16a34a", // Primary Brand Green
    700: "#15803d",
    800: "#166534",
    900: "#14532d", // Secondary Deep Forest
    950: "#052e16",
  },
  harvest: {
    50: "#fffbeb",
    100: "#fef3c7",
    200: "#fde68a",
    300: "#fcd34d",
    400: "#fbbf24",
    500: "#f59e0b",
    600: "#d97706",
    700: "#b45309",
    800: "#92400e",
    900: "#78350f",
  },
  emerald: {
    50: "#ecfdf5",
    100: "#d1fae5",
    300: "#6ee7b7",
    400: "#34d399",
    500: "#10b981",
    600: "#059669",
    700: "#047857",
    800: "#065f46",
    900: "#064e3b", // Hero surface
    950: "#022c22", // Active tracking surface
  },
  slate: {
    50: "#f8fafc", // App canvas
    100: "#f1f5f9",
    200: "#e2e8f0",
    300: "#cbd5e1",
    400: "#94a3b8",
    500: "#64748b",
    600: "#475569",
    700: "#334155",
    800: "#1e293b",
    900: "#0f172a", // Primary text & dark card
    950: "#020617",
  },
  rose: {
    50: "#fff1f2",
    100: "#ffe4e6",
    200: "#fecdd3",
    500: "#f43f5e",
    600: "#e11d48",
    700: "#be123c",
    800: "#9f1239",
  },
  amber: {
    50: "#fffbeb",
    100: "#fef3c7",
    200: "#fde68a",
    300: "#fcd34d",
    400: "#fbbf24",
    500: "#f59e0b",
    600: "#d97706",
    700: "#b45309",
    800: "#92400e",
  },
  white: "#ffffff",
  black: "#000000",
} as const;

export const CATEGORY_COLORS: Record<string, { bg: string; text: string }> = {
  "fruits-veggies": { bg: "#ecfdf5", text: "#047857" },
  "dairy-eggs": { bg: "#fffbeb", text: "#b45309" },
  "meat-seafood": { bg: "#fff1f2", text: "#be123c" },
  bakery: { bg: "#fff7ed", text: "#c2410c" },
  beverages: { bg: "#ecfeff", text: "#0e7490" },
  snacks: { bg: "#fefce8", text: "#a16207" },
  household: { bg: "#eef2ff", text: "#4338ca" },
  frozen: { bg: "#f0f9ff", text: "#0369a1" },
  "personal-care": { bg: "#fdf2f8", text: "#be185d" },
};

export const FONTS = {
  regular: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semibold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
  extrabold: "PlusJakartaSans_800ExtraBold",
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 9999,
} as const;

export const SHADOWS = {
  card: {
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  fresh: {
    shadowColor: "#16a34a",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 5,
  },
  dark: {
    shadowColor: "#022c22",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 6,
  },
} as const;
