export interface Store {
  id: string;
  name: string;
  slug: string;
  rating: number;
  reviewsCount: number;
  deliveryTime: string;
  deliveryFee: number;
  minOrder: number;
  distance: string;
  tags: string[];
  logo: string;
  banner: string;
  description: string;
  address: string;
  featured?: boolean;
}

export interface Product {
  id: string;
  name: string;
  storeId: string;
  storeName: string;
  price: number;
  originalPrice?: number;
  discountBadge?: string;
  unit: string;
  category: string;
  rating: number;
  reviewsCount: number;
  image: string;
  stock: number;
  organic: boolean;
  origin: string;
  description: string;
  nutrition?: {
    calories: string;
    fat: string;
    carbs: string;
    protein: string;
  };
  harvestDate?: string;
  expiryDate?: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  itemCount: number;
  bgColor: string;
  textColor: string;
}

export interface CartItem {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  unit: string;
  image: string;
  storeId: string;
  storeName: string;
  quantity: number;
  stock: number;
  organic?: boolean;
}

export interface StoreGroup {
  storeId: string;
  storeName: string;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
}

export interface AppliedCoupon {
  code: string;
  discountType: string;
  value: number;
  discount: number;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: "customer";
  phone?: string;
}

export interface CustomerAddress {
  id: string;
  user_id: string;
  label: string;
  full_name: string;
  phone: string;
  address: string;
  apartment?: string | null;
  city: string;
  state: string;
  zip_code: string;
  instructions?: string | null;
  is_default: boolean;
  created_at: string;
}

export interface ProductReview {
  id: string;
  product_id: string;
  user_id: string;
  reviewer_name: string;
  rating: number;
  comment: string;
  created_at: string;
  products?: { id: string; name: string; image: string } | null;
}

export interface WishlistEntry {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
  product: Product | null;
}

export interface CustomerNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

export interface ActiveCoupon {
  code: string;
  discount_type: string;
  value: number;
  min_order: number;
}

export type RootStackParamList = {
  Login: { redirectTo?: string; prefillEmail?: string } | undefined;
  Register: undefined;
  ForgotPassword: { email?: string } | undefined;
  MainTabs: undefined;
  Search: { initialQuery?: string } | undefined;
  StoreDetail: { slug: string };
  ProductDetail: { productId: string };
  Checkout: undefined;
  OrderSuccess: {
    orderId: string;
    orderNumber: string;
    mode?: "card" | "cod" | "test";
  };
  Refunds: { orderId?: string } | undefined;
};

export type MainTabParamList = {
  HomeTab: undefined;
  CatalogTab: { category?: string; store?: string; discount?: boolean; query?: string } | undefined;
  StoresTab: undefined;
  CartTab: undefined;
  AccountTab: { tab?: "orders" | "addresses" | "payments" | "wishlist" | "reviews" | "notifications" } | undefined;
};
