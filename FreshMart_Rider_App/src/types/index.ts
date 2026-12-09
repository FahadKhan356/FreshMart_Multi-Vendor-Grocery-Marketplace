export type DeliveryStatus = "assigned" | "picked_up" | "in_transit" | "delivered" | "failed";

export interface RiderProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  vehicle: string;
  equipment: string;
  isOnline: boolean;
  status: string;
}

export interface TempLogEntry {
  temp: number;
  recordedAt: string;
  note?: string;
}

export interface ManifestItem {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  price: number;
  totalPrice: number;
  checked: boolean;
}

export interface RiderDelivery {
  id: string;
  vendorOrderId: string;
  orderId: string;
  orderNumber: string;
  storeId: string;
  storeName: string;
  pickupAddress: string;
  dropoffAddress: string;
  customerName: string;
  customerPhone: string;
  deliveryInstructions: string | null;
  deliveryWindow: string | null;
  status: DeliveryStatus;
  vendorOrderStatus: string;
  bagTempCelsius: number;
  courierFee: number;
  tipAmount: number;
  proofNote: string | null;
  pickedUpAt: string | null;
  completedAt: string | null;
  createdAt: string;
  checkedItems: string[];
  tempLog: TempLogEntry[];
  items: ManifestItem[];
  riderLat?: number | null;
  riderLng?: number | null;
  riderHeading?: number;
  riderSpeedKmh?: number;
  pickupLat?: number;
  pickupLng?: number;
  dropoffLat?: number;
  dropoffLng?: number;
  lastLocationAt?: string | null;
}

export interface AvailablePickup {
  vendorOrderId: string;
  orderId: string;
  orderNumber: string;
  storeId: string;
  storeName: string;
  pickupAddress: string;
  dropoffAddress: string;
  customerName: string;
  deliveryWindow: string | null;
  vendorOrderStatus: string;
  subtotal: number;
  estimatedFee: number;
  estimatedTip: number;
  itemCount: number;
  createdAt: string;
}

export interface RiderNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  link: string | null;
  createdAt: string;
}

export interface DailyEarnings {
  date: string;
  trips: number;
  fees: number;
  tips: number;
  total: number;
}

export interface RiderPayout {
  id: string;
  payoutNumber: string;
  amount: number;
  method: string;
  status: string;
  stripeTransferId?: string | null;
  createdAt: string;
}

export interface StripePayoutStatus {
  connected: boolean;
  accountId: string | null;
  payoutsEnabled: boolean;
  bankLast4: string | null;
  bankName: string | null;
  bankAccountHolder?: string | null;
}

export interface EarningsPayload {
  todayTotal: number;
  todayTrips: number;
  totalTips: number;
  avgTip: number;
  lifetimeEarned: number;
  totalCashedOut: number;
  availableBalance: number;
  dailyTotals: DailyEarnings[];
  completedDeliveries: RiderDelivery[];
  payouts: RiderPayout[];
  stripeStatus?: StripePayoutStatus;
}
