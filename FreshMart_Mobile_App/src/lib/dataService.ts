import { Platform } from "react-native";
import Constants from "expo-constants";
import { supabase, isSupabaseConfigured } from "./supabase";
import { FALLBACK_CATEGORIES, FALLBACK_PRODUCTS, FALLBACK_STORES } from "../data/fallbackData";
import { CATEGORY_COLORS } from "../theme/theme";
import {
  ActiveCoupon,
  Category,
  CustomerAddress,
  CustomerNotification,
  Product,
  ProductReview,
  Store,
  WishlistEntry,
} from "../types";

function resolveApiBaseUrl(): string {
  const configured = (process.env.EXPO_PUBLIC_API_BASE_URL || "").trim().replace(/\/+$/, "");
  const isLocalConfigured =
    !configured ||
    configured.includes("localhost") ||
    configured.includes("127.0.0.1");

  if (!isLocalConfigured) {
    return configured;
  }

  // Auto-detect Mac/PC LAN IP from Expo Go / Dev Client hostUri (e.g. "192.168.0.26:8081")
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

  return configured || "http://localhost:3000";
}

export const API_BASE_URL = resolveApiBaseUrl();

function mapStore(row: any): Store {
  const isImageUrl = typeof row.logo === "string" && row.logo.startsWith("http");
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    rating: Number(row.rating || 4.9),
    reviewsCount: Number(row.reviews_count || 120),
    deliveryTime: row.delivery_time || "25-35 mins",
    deliveryFee: Number(row.delivery_fee ?? 2.99),
    minOrder: Number(row.min_order ?? 15),
    distance: row.distance || "1.2 miles",
    tags: Array.isArray(row.tags)
      ? row.tags
      : ["100% Certified Organic", "Cold-Chain Verified"],
    logo: isImageUrl
      ? row.logo
      : row.banner ||
        "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=200&q=80",
    banner:
      row.banner ||
      "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1200&q=80",
    description: row.description || "Verified local FreshMart grocery partner.",
    address: row.address || "Brooklyn, NY",
    featured: true,
  };
}

function mapProduct(row: any): Product {
  return {
    id: row.id,
    name: row.name,
    storeId: row.store_id,
    storeName: row.stores?.name || row.store_name || "FreshMart Partner",
    price: Number(row.price || 0),
    originalPrice: row.original_price ? Number(row.original_price) : undefined,
    discountBadge: row.discount_badge || undefined,
    unit: row.unit || "Each",
    category: row.category_id || "fruits-veggies",
    rating: Number(row.rating || 4.8),
    reviewsCount: Number(row.reviews_count || 24),
    image:
      row.image ||
      "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80",
    stock: Number(row.stock ?? 0),
    organic: Boolean(row.organic),
    origin: row.origin || "Hudson Valley, NY",
    description: row.description || "Fresh farm-direct organic grocery item.",
    nutrition: row.nutrition || undefined,
    harvestDate: row.harvest_date || undefined,
    expiryDate: row.expiry_date || undefined,
  };
}

export async function getLiveCategories(): Promise<Category[]> {
  if (!isSupabaseConfigured) return FALLBACK_CATEGORIES;
  try {
    const { data, error } = await supabase
      .from("categories")
      .select("*")
      .order("item_count", { ascending: false });
    if (error || !data || data.length === 0) return FALLBACK_CATEGORIES;
    return data.map((c: any) => {
      const palette = CATEGORY_COLORS[c.id] || { bg: "#ecfdf5", text: "#047857" };
      return {
        id: c.id,
        name: c.name,
        icon: c.icon || "Leaf",
        itemCount: Number(c.item_count || 0),
        bgColor: palette.bg,
        textColor: palette.text,
      };
    });
  } catch {
    return FALLBACK_CATEGORIES;
  }
}

export async function getLiveStores(): Promise<Store[]> {
  if (!isSupabaseConfigured) return FALLBACK_STORES;
  try {
    const { data, error } = await supabase
      .from("stores")
      .select("*")
      .eq("status", "approved")
      .order("created_at", { ascending: true });
    if (error || !data || data.length === 0) return FALLBACK_STORES;
    return data.map(mapStore);
  } catch {
    return FALLBACK_STORES;
  }
}

export async function getLiveStoreBySlug(slug: string): Promise<Store | null> {
  if (!isSupabaseConfigured) {
    return FALLBACK_STORES.find((s) => s.slug === slug) || null;
  }
  try {
    const { data, error } = await supabase
      .from("stores")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();
    if (error || !data) {
      return FALLBACK_STORES.find((s) => s.slug === slug) || null;
    }
    return mapStore(data);
  } catch {
    return FALLBACK_STORES.find((s) => s.slug === slug) || null;
  }
}

export async function getStoreSlugById(storeId: string): Promise<string | null> {
  if (!isSupabaseConfigured) {
    return FALLBACK_STORES.find((s) => s.id === storeId)?.slug || null;
  }
  try {
    const { data } = await supabase
      .from("stores")
      .select("slug")
      .eq("id", storeId)
      .maybeSingle();
    return data?.slug || null;
  } catch {
    return null;
  }
}

export async function getLiveProducts(filters?: { storeId?: string }): Promise<Product[]> {
  if (!isSupabaseConfigured) {
    return filters?.storeId
      ? FALLBACK_PRODUCTS.filter((p) => p.storeId === filters.storeId)
      : FALLBACK_PRODUCTS;
  }
  try {
    let query = supabase
      .from("products")
      .select("*, stores(id, name, slug)")
      .eq("is_available", true)
      .order("created_at", { ascending: false });

    if (filters?.storeId) {
      query = query.eq("store_id", filters.storeId);
    }

    const { data, error } = await query;
    if (error || !data || data.length === 0) {
      return filters?.storeId
        ? FALLBACK_PRODUCTS.filter((p) => p.storeId === filters.storeId)
        : FALLBACK_PRODUCTS;
    }
    return data.map(mapProduct);
  } catch {
    return FALLBACK_PRODUCTS;
  }
}

export async function getLiveProductById(id: string): Promise<Product | null> {
  if (!isSupabaseConfigured) {
    return FALLBACK_PRODUCTS.find((p) => p.id === id) || null;
  }
  try {
    const { data, error } = await supabase
      .from("products")
      .select("*, stores(id, name, slug)")
      .eq("id", id)
      .maybeSingle();
    if (error || !data) {
      return FALLBACK_PRODUCTS.find((p) => p.id === id) || null;
    }
    return mapProduct(data);
  } catch {
    return FALLBACK_PRODUCTS.find((p) => p.id === id) || null;
  }
}

export async function getFlashDealProducts(): Promise<Product[]> {
  if (!isSupabaseConfigured) {
    return FALLBACK_PRODUCTS.filter((p) => p.discountBadge).slice(0, 2);
  }
  try {
    const { data, error } = await supabase
      .from("products")
      .select("*, stores(id, name, slug)")
      .eq("is_available", true)
      .not("discount_badge", "is", null)
      .order("created_at", { ascending: false })
      .limit(4);
    if (error || !data || data.length === 0) {
      return FALLBACK_PRODUCTS.filter((p) => p.discountBadge).slice(0, 2);
    }
    return data.map(mapProduct);
  } catch {
    return FALLBACK_PRODUCTS.filter((p) => p.discountBadge).slice(0, 2);
  }
}

export async function searchCatalogLive(
  query: string,
  storeId?: string
): Promise<{ products: Product[]; stores: Store[] }> {
  const q = query.trim();
  if (!q) return { products: [], stores: [] };

  if (!isSupabaseConfigured) {
    const lower = q.toLowerCase();
    return {
      products: FALLBACK_PRODUCTS.filter(
        (p) =>
          (!storeId || storeId === "all" || p.storeId === storeId) &&
          (p.name.toLowerCase().includes(lower) || p.storeName.toLowerCase().includes(lower))
      ).slice(0, 8),
      stores: FALLBACK_STORES.filter((s) => s.name.toLowerCase().includes(lower)).slice(0, 4),
    };
  }

  try {
    let prodQuery = supabase
      .from("products")
      .select("*, stores(id, name, slug)")
      .eq("is_available", true)
      .ilike("name", `%${q}%`)
      .limit(8);

    if (storeId && storeId !== "all") {
      prodQuery = prodQuery.eq("store_id", storeId);
    }

    const [prodRes, storeRes] = await Promise.all([
      prodQuery,
      supabase
        .from("stores")
        .select("*")
        .eq("status", "approved")
        .ilike("name", `%${q}%`)
        .limit(4),
    ]);

    return {
      products: (prodRes.data || []).map(mapProduct),
      stores: (storeRes.data || []).map(mapStore),
    };
  } catch {
    return { products: [], stores: [] };
  }
}

export async function getActiveCoupons(): Promise<ActiveCoupon[]> {
  if (!isSupabaseConfigured) {
    return [{ code: "FRESH10", discount_type: "percent", value: 10, min_order: 20 }];
  }
  try {
    const { data, error } = await supabase
      .from("coupons")
      .select("code, discount_type, value, min_order")
      .eq("is_active", true)
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data.map((c: any) => ({
      code: c.code,
      discount_type: c.discount_type,
      value: Number(c.value),
      min_order: Number(c.min_order || 0),
    }));
  } catch {
    return [];
  }
}

export async function validateCouponMobile(code: string, subtotal: number) {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return { ok: false, error: "Enter a promo code." };

  try {
    const res = await fetch(`${API_BASE_URL}/api/mobile/coupons/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: normalized, subtotal }),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // Direct Supabase fallback if Next.js API server isn't reachable
  }

  if (isSupabaseConfigured) {
    try {
      const { data } = await supabase
        .from("coupons")
        .select("*")
        .ilike("code", normalized)
        .eq("is_active", true)
        .maybeSingle();

      if (data) {
        const minOrder = Number(data.min_order || 0);
        if (subtotal < minOrder) {
          return { ok: false, error: `Minimum order of $${minOrder.toFixed(2)} required for ${data.code}.` };
        }
        const val = Number(data.value || 0);
        const discount =
          data.discount_type === "percent"
            ? Math.round(Math.min((subtotal * val) / 100, subtotal) * 100) / 100
            : Math.round(Math.min(val, subtotal) * 100) / 100;
        return {
          ok: true,
          coupon: { code: data.code, discount_type: data.discount_type, value: val },
          discount,
        };
      }
    } catch {}
  }

  if (normalized === "FRESH10") {
    const discount = Math.round(subtotal * 0.1 * 100) / 100;
    return {
      ok: true,
      coupon: { code: "FRESH10", discount_type: "percent", value: 10 },
      discount,
    };
  }

  return { ok: false, error: "Invalid or expired promo code." };
}

export async function getCustomerWishlistIds(userId: string): Promise<string[]> {
  if (!userId || !isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from("wishlists")
      .select("product_id")
      .eq("user_id", userId);
    if (error || !data) return [];
    return data.map((r: any) => r.product_id);
  } catch {
    return [];
  }
}

export async function getCustomerWishlist(userId: string): Promise<WishlistEntry[]> {
  if (!userId || !isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from("wishlists")
      .select("id, user_id, product_id, created_at, products(*, stores(id, name, slug))")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data.map((row: any) => ({
      id: row.id,
      user_id: row.user_id,
      product_id: row.product_id,
      created_at: row.created_at,
      product: row.products ? mapProduct(row.products) : null,
    }));
  } catch {
    return [];
  }
}

export async function toggleWishlistMobile(userId: string, productId: string) {
  if (!userId || !isSupabaseConfigured) {
    return { success: false, error: "Sign in to save favorite items." };
  }

  // Try Next.js backend first (handles both demo & Supabase Auth users reliably)
  try {
    const baseUrl = resolveApiBaseUrl();
    const res = await fetch(`${baseUrl}/api/mobile/wishlist`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, productId }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      return { success: true, wishlisted: Boolean(data.wishlisted) };
    }
  } catch {
    // Fallback to direct Supabase query if backend isn't reachable
  }

  try {
    const { data: existing } = await supabase
      .from("wishlists")
      .select("id")
      .eq("user_id", userId)
      .eq("product_id", productId)
      .maybeSingle();

    if (existing) {
      const { error } = await supabase.from("wishlists").delete().eq("id", existing.id);
      if (error) return { success: false, error: error.message };
      return { success: true, wishlisted: false };
    }

    const { error } = await supabase.from("wishlists").insert({
      user_id: userId,
      product_id: productId,
    });
    if (error) return { success: false, error: error.message };
    return { success: true, wishlisted: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to update favorites." };
  }
}

export async function getProductReviews(productId: string): Promise<ProductReview[]> {
  if (!isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from("reviews")
      .select("*")
      .eq("product_id", productId)
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data;
  } catch {
    return [];
  }
}

export async function getCustomerReviews(userId: string): Promise<ProductReview[]> {
  if (!userId || !isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from("reviews")
      .select("*, products(id, name, image)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data;
  } catch {
    return [];
  }
}

export async function submitReviewMobile(input: {
  userId: string;
  reviewerName: string;
  productId: string;
  rating: number;
  comment: string;
}) {
  if (!input.userId) return { success: false, error: "Please sign in to submit a review." };
  if (input.comment.trim().length < 5) {
    return { success: false, error: "Please write at least 5 characters." };
  }

  let alreadyReviewed = false;
  if (isSupabaseConfigured) {
    try {
      const { data: existing } = await supabase
        .from("reviews")
        .select("id")
        .eq("product_id", input.productId)
        .eq("user_id", input.userId)
        .maybeSingle();
      alreadyReviewed = Boolean(existing);
    } catch {}
  }

  // Try Next.js backend first (uses admin client & recomputes product avg rating)
  try {
    const baseUrl = resolveApiBaseUrl();
    const res = await fetch(`${baseUrl}/api/mobile/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: input.userId,
        productId: input.productId,
        rating: input.rating,
        comment: input.comment.trim(),
      }),
    });
    const data = await res.json();
    if (res.ok && data.success && data.review) {
      return {
        success: true,
        review: data.review as ProductReview,
        updated: alreadyReviewed,
      };
    }
    if (!res.ok && data?.error) {
      return { success: false, error: data.error };
    }
  } catch {
    // Fallback to direct Supabase upsert when backend isn't running
  }

  try {
    const { data, error } = await supabase
      .from("reviews")
      .upsert(
        {
          user_id: input.userId,
          product_id: input.productId,
          reviewer_name: input.reviewerName || "FreshMart Customer",
          rating: input.rating,
          comment: input.comment.trim(),
        },
        { onConflict: "product_id,user_id" }
      )
      .select()
      .single();

    if (error) return { success: false, error: error.message };
    return {
      success: true,
      review: data as ProductReview,
      updated: alreadyReviewed,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to publish review." };
  }
}

export async function deleteReviewMobile(userId: string, reviewId: string) {
  try {
    const { error } = await supabase
      .from("reviews")
      .delete()
      .eq("id", reviewId)
      .eq("user_id", userId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to delete review." };
  }
}

export async function getCustomerAddresses(userId: string): Promise<CustomerAddress[]> {
  if (!userId || !isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from("addresses")
      .select("*")
      .eq("user_id", userId)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data;
  } catch {
    return [];
  }
}

export async function saveAddressMobile(input: {
  id?: string;
  userId: string;
  label: string;
  fullName: string;
  phone: string;
  address: string;
  apartment?: string;
  city: string;
  state: string;
  zipCode: string;
  instructions?: string;
  isDefault?: boolean;
}) {
  try {
    if (input.isDefault) {
      await supabase.from("addresses").update({ is_default: false }).eq("user_id", input.userId);
    }

    const payload = {
      user_id: input.userId,
      label: input.label.trim() || "Home",
      full_name: input.fullName.trim(),
      phone: input.phone.trim(),
      address: input.address.trim(),
      apartment: input.apartment?.trim() || null,
      city: input.city.trim(),
      state: input.state.trim(),
      zip_code: input.zipCode.trim(),
      instructions: input.instructions?.trim() || null,
      is_default: Boolean(input.isDefault),
    };

    if (input.id) {
      const { data, error } = await supabase
        .from("addresses")
        .update(payload)
        .eq("id", input.id)
        .eq("user_id", input.userId)
        .select()
        .single();
      if (error) return { success: false, error: error.message };
      return { success: true, address: data };
    }

    const { data, error } = await supabase.from("addresses").insert(payload).select().single();
    if (error) return { success: false, error: error.message };
    return { success: true, address: data };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to save address." };
  }
}

export async function deleteAddressMobile(userId: string, addressId: string) {
  try {
    const { error } = await supabase
      .from("addresses")
      .delete()
      .eq("id", addressId)
      .eq("user_id", userId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to delete address." };
  }
}

export async function setDefaultAddressMobile(userId: string, addressId: string) {
  try {
    await supabase.from("addresses").update({ is_default: false }).eq("user_id", userId);
    const { error } = await supabase
      .from("addresses")
      .update({ is_default: true })
      .eq("id", addressId)
      .eq("user_id", userId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to update default address." };
  }
}

export async function getCustomerNotifications(userId: string): Promise<CustomerNotification[]> {
  if (!userId || !isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30);
    if (error || !data) return [];
    return data;
  } catch {
    return [];
  }
}

export async function markNotificationReadMobile(userId: string, notificationId?: string) {
  try {
    let query = supabase.from("notifications").update({ is_read: true }).eq("user_id", userId);
    if (notificationId) {
      query = query.eq("id", notificationId);
    }
    const { error } = await query;
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to mark read." };
  }
}

export async function getCustomerOrdersWithTracking(customerId: string) {
  if (!customerId || !isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from("orders")
      .select(`
        *,
        vendor_orders (
          id,
          store_id,
          subtotal,
          status,
          tracking_number,
          courier_id,
          stores (id, name, slug, logo),
          order_items (
            id,
            product_id,
            name,
            unit,
            price,
            quantity,
            total_price
          ),
          deliveries (
            id,
            status,
            bag_temp_celsius,
            pickup_address,
            dropoff_address,
            completed_at
          )
        )
      `)
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data;
  } catch {
    return [];
  }
}

export async function getOrderDetailsMobile(orderId: string) {
  if (!orderId || !isSupabaseConfigured) return null;
  try {
    const { data, error } = await supabase
      .from("orders")
      .select(`
        *,
        vendor_orders (
          id,
          store_id,
          subtotal,
          status,
          stores (id, name, slug),
          order_items (id, name, quantity, price, total_price)
        )
      `)
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return null;
    return data;
  } catch {
    return null;
  }
}

export async function getCustomerRefundClaims(customerId: string) {
  if (!customerId || !isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from("refund_requests")
      .select("*, stores(name), orders(order_number)")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data;
  } catch {
    return [];
  }
}

export async function createOrderMobile(payload: {
  customerId?: string;
  customerEmail?: string;
  couponCode?: string;
  paymentMethod: "card" | "cod";
  deliveryFeeOverride?: number;
  shippingAddress: {
    fullName: string;
    phone: string;
    address: string;
    apartment?: string;
    city: string;
    state: string;
    zipCode: string;
  };
  deliveryWindow: string;
  deliveryInstructions?: string;
  tipAmount: number;
  items: Array<{
    id: string;
    name: string;
    price: number;
    quantity: number;
    unit: string;
    storeId: string;
    storeName: string;
    image: string;
  }>;
}) {
  const baseUrl = resolveApiBaseUrl();
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/mobile/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      `Network request failed (${baseUrl}). Make sure the FreshMart Next.js backend is running (npm run dev) on the same Wi-Fi.`
    );
  }
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to create order.");
  }
  return data as {
    success: boolean;
    orderId: string;
    orderNumber: string;
    total: number;
    checkoutUrl?: string;
    sessionId?: string;
    mode?: "card" | "cod" | "test";
  };
}

export async function syncStripeSessionMobile(sessionId: string) {
  if (!sessionId || !sessionId.startsWith("cs_")) return;
  const baseUrl = resolveApiBaseUrl();
  try {
    await fetch(`${baseUrl}/api/mobile/orders/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    });
  } catch {}
}

export async function submitRefundClaimMobile(payload: {
  customerId?: string;
  orderId: string;
  vendorOrderId?: string;
  storeId?: string;
  reason: string;
  additionalDetails: string;
  imageUrl?: string;
  items: Array<{
    orderItemId: string;
    name: string;
    quantity: number;
    amount: number;
  }>;
}) {
  const baseUrl = resolveApiBaseUrl();
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/mobile/refunds`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      `Network request failed (${baseUrl}). Make sure the FreshMart Next.js backend is running (npm run dev) on the same Wi-Fi.`
    );
  }
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || "Failed to submit refund claim.");
  }
  return data as {
    success: boolean;
    claimNumber: string;
    amount: number;
  };
}
