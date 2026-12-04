export function formatPrice(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `$${safe.toFixed(2)}`;
}

export function getOrderProgress(order: any): { pct: number; stepLabel: string; stepIndex: number } {
  const s = order?.order_status || order?.vendor_orders?.[0]?.status || "pending";
  const delStatus = order?.vendor_orders?.[0]?.deliveries?.[0]?.status;
  if (s === "delivered" || delStatus === "delivered" || s === "completed") {
    return { pct: 100, stepLabel: "Delivered", stepIndex: 4 };
  }
  if (s === "out_for_delivery" || delStatus === "in_transit" || s === "dispatched") {
    return { pct: 75, stepLabel: "Out for Delivery", stepIndex: 3 };
  }
  if (s === "ready_for_pickup" || s === "ready" || delStatus === "picked_up") {
    return { pct: 50, stepLabel: "Ready / Thermal Pack Sealed", stepIndex: 2 };
  }
  if (s === "preparing" || s === "paid" || s === "accepted") {
    return { pct: 25, stepLabel: "Preparing at Store", stepIndex: 2 };
  }
  if (s === "cancelled" || s === "rejected") {
    return { pct: 0, stepLabel: "Cancelled", stepIndex: 0 };
  }
  return { pct: 15, stepLabel: "Order Placed", stepIndex: 1 };
}

export function getInitials(name?: string | null): string {
  if (!name) return "G";
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("")
    .slice(0, 2);
}
