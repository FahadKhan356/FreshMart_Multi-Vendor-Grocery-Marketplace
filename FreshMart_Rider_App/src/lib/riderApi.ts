import { Platform } from "react-native";
import Constants from "expo-constants";
import type {
  AvailablePickup,
  EarningsPayload,
  RiderDelivery,
  RiderNotification,
  RiderProfile,
} from "../types";

export function resolveApiBaseUrl(): string {
  const configured = (process.env.EXPO_PUBLIC_API_BASE_URL || "").trim().replace(/\/+$/, "");
  const isLocalConfigured =
    !configured || configured.includes("localhost") || configured.includes("127.0.0.1");

  if (!isLocalConfigured) {
    return configured;
  }

  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
    (Constants as any).manifest?.debuggerHost ||
    "";

  if (typeof hostUri === "string" && hostUri.length > 0) {
    const host = hostUri.split(":")[0];
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      return `http://${host}:3000`;
    }
  }

  if (Platform.OS === "android") {
    return "http://10.0.2.2:3000";
  }

  return "http://localhost:3000";
}

async function fetchWithTimeout(url: string, options?: RequestInit, timeoutMs = 15000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

let workingBaseUrl: string | null = null;

async function fetchWithFallback(pathAndQuery: string, options?: RequestInit): Promise<Response> {
  const primary = workingBaseUrl || resolveApiBaseUrl();
  try {
    const res = await fetchWithTimeout(`${primary}${pathAndQuery}`, options, 25000);
    workingBaseUrl = primary;
    return res;
  } catch (err) {
    // On iOS Simulator, if LAN IP fails/times out, try localhost:3000 directly
    if (Platform.OS === "ios" && !primary.includes("localhost")) {
      const res = await fetchWithTimeout(`http://localhost:3000${pathAndQuery}`, options, 20000);
      workingBaseUrl = "http://localhost:3000";
      return res;
    }
    throw err;
  }
}

async function apiGet<T>(params: Record<string, string>): Promise<T & { success: boolean; error?: string }> {
  try {
    const qs = new URLSearchParams(params).toString();
    const res = await fetchWithFallback(`/api/mobile/courier?${qs}`);
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      return { success: false, error: `Server returned HTTP ${res.status}` } as any;
    }
  } catch (err: any) {
    const msg =
      err?.name === "AbortError"
        ? "Backend timed out. Make sure 'npm run dev' is running on port 3000."
        : "Cannot reach FreshMart backend (port 3000). Run 'npm run dev' in root folder.";
    return { success: false, error: msg } as any;
  }
}

async function apiPost<T>(body: Record<string, any>): Promise<T & { success: boolean; error?: string }> {
  try {
    const res = await fetchWithFallback(`/api/mobile/courier`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      return { success: false, error: `Server returned HTTP ${res.status}` } as any;
    }
  } catch (err: any) {
    const msg =
      err?.name === "AbortError"
        ? "Backend timed out. Make sure 'npm run dev' is running on port 3000."
        : "Cannot reach FreshMart backend (port 3000). Run 'npm run dev' in root folder.";
    return { success: false, error: msg } as any;
  }
}

export async function fetchRiderDashboard(courierId: string) {
  return apiGet<{
    assigned?: RiderDelivery[];
    completed?: RiderDelivery[];
    available?: AvailablePickup[];
    profile?: RiderProfile;
    notifications?: RiderNotification[];
  }>({ courierId, view: "dashboard" });
}

export async function fetchRiderRoute(courierId: string) {
  return apiGet<{ activeDeliveries?: RiderDelivery[] }>({ courierId, view: "route" });
}

export async function fetchRiderEarnings(courierId: string) {
  return apiGet<Partial<EarningsPayload>>({ courierId, view: "earnings" });
}

export async function fetchRiderProfile(courierId: string) {
  return apiGet<{
    profile?: RiderProfile;
    completedCount?: number;
    notifications?: RiderNotification[];
  }>({ courierId, view: "profile" });
}

export async function setRiderOnlineStatus(courierId: string, isOnline: boolean) {
  return apiPost<{ isOnline?: boolean }>({
    action: "toggle_online",
    courierId,
    isOnline,
  });
}

export async function acceptPickupJob(courierId: string, vendorOrderId: string) {
  return apiPost<{ deliveryId?: string }>({
    action: "accept",
    courierId,
    vendorOrderId,
  });
}

export async function advanceDeliveryStage(
  courierId: string,
  deliveryId: string,
  nextStatus: "picked_up" | "in_transit" | "delivered",
  opts?: { bagTempCelsius?: number; proofNote?: string }
) {
  return apiPost<{ status?: string }>({
    action: "update_status",
    courierId,
    deliveryId,
    nextStatus,
    ...opts,
  });
}

export async function toggleChecklistItem(
  courierId: string,
  deliveryId: string,
  orderItemId: string
) {
  return apiPost<{ checkedItems?: string[] }>({
    action: "toggle_item",
    courierId,
    deliveryId,
    orderItemId,
  });
}

export async function recordBagTemperature(
  courierId: string,
  deliveryId: string,
  tempCelsius: number,
  note?: string
) {
  return apiPost<{ bagTempCelsius?: number; tempLog?: any[] }>({
    action: "log_temp",
    courierId,
    deliveryId,
    tempCelsius,
    note,
  });
}

export async function saveRiderBankAccount(
  courierId: string,
  input: {
    accountHolder: string;
    bankName: string;
    routingNumber: string;
    accountNumber: string;
  }
) {
  return apiPost<{
    bankName?: string;
    bankLast4?: string;
    bankAccountHolder?: string;
    accountId?: string;
  }>({
    action: "save_bank_account",
    courierId,
    ...input,
  });
}

export async function setupRiderStripeConnect(courierId: string) {
  return apiPost<{
    onboardingUrl?: string | null;
    accountId?: string;
    payoutsEnabled?: boolean;
    bankLast4?: string;
    bankName?: string;
    mode?: string;
  }>({
    action: "setup_stripe",
    courierId,
  });
}

export async function triggerRiderCashout(
  courierId: string,
  payoutMethod: "stripe_standard" | "stripe_instant" = "stripe_standard"
) {
  return apiPost<{
    amount?: number;
    netAmount?: number;
    payoutNumber?: string;
    method?: string;
    stripeTransferId?: string | null;
  }>({
    action: "cashout",
    courierId,
    payoutMethod,
  });
}

export async function saveRiderProfile(
  courierId: string,
  input: { fullName: string; phone: string; vehicle: string; equipment: string }
) {
  return apiPost<{}>({
    action: "update_profile",
    courierId,
    ...input,
  });
}

export async function markAllNotificationsRead(courierId: string) {
  return apiPost<{}>({
    action: "mark_notifications_read",
    courierId,
  });
}

export async function pushRiderLocation(
  courierId: string,
  payload: {
    deliveryId?: string;
    lat: number;
    lng: number;
    heading?: number;
    speedKmh?: number;
  }
) {
  return apiPost<{
    lat?: number;
    lng?: number;
    heading?: number;
    speedKmh?: number;
    lastLocationAt?: string;
  }>({
    action: "update_location",
    courierId,
    ...payload,
  });
}
