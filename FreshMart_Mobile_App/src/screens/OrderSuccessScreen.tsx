import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  CheckCircle2,
  Sparkles,
  Clock,
  MapPin,
  Truck,
  Store,
  ShieldCheck,
  Receipt,
  ArrowRight,
} from "lucide-react-native";
import { RootStackParamList } from "../types";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";
import { getOrderDetailsMobile } from "../lib/dataService";
import { formatPrice } from "../utils/format";

type Props = NativeStackScreenProps<RootStackParamList, "OrderSuccess">;

export function OrderSuccessScreen({ navigation, route }: Props) {
  const { orderId, orderNumber, mode } = route.params;
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getOrderDetailsMobile(orderId)
      .then(setOrder)
      .finally(() => setLoading(false));
  }, [orderId]);

  const addr = order?.shipping_address;
  const addressText = addr
    ? `${addr.address}${addr.apartment ? `, ${addr.apartment}` : ""}, ${addr.city}, ${addr.state} ${addr.zipCode}`
    : "Delivery address on file";

  const statusBadge =
    mode === "cod" || order?.payment_method === "cod"
      ? "Cash on Delivery Confirmed"
      : mode === "test"
      ? "Order Confirmed (Test Payment)"
      : "Payment Confirmed via Stripe";

  return (
    <SafeAreaView style={styles.safe}>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.fresh[600]} />
          <Text style={styles.loadingText}>Loading order confirmation...</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <View style={styles.checkCircle}>
              <CheckCircle2 size={46} color={COLORS.fresh[600]} />
            </View>

            <View style={styles.statusPill}>
              <Sparkles size={13} color={COLORS.fresh[600]} />
              <Text style={styles.statusText}>{statusBadge}</Text>
            </View>

            <Text style={styles.title}>Order Confirmed!</Text>
            <Text style={styles.subtitle}>
              Thank you for choosing FreshMart! Your order{" "}
              <Text style={styles.boldOrder}>#{order?.order_number || orderNumber}</Text> has been
              dispatched to local merchant kitchens &amp; cold-storage depots.
            </Text>
          </View>

          <View style={styles.card}>
            <View style={styles.windowRow}>
              <View style={styles.rowLeft}>
                <Clock size={15} color={COLORS.fresh[600]} />
                <Text style={styles.windowLabel}>Delivery Window</Text>
              </View>
              <View style={styles.windowPill}>
                <Text style={styles.windowPillText}>
                  {order?.delivery_window || "30-Min Rapid Express"}
                </Text>
              </View>
            </View>

            <View style={styles.infoBlock}>
              <Text style={styles.infoLabel}>Delivery Destination</Text>
              <View style={styles.infoValueRow}>
                <MapPin size={14} color={COLORS.fresh[600]} />
                <Text style={styles.infoValue}>{addressText}</Text>
              </View>
            </View>

            <View style={styles.infoBlock}>
              <Text style={styles.infoLabel}>Total Paid / Due</Text>
              <View style={styles.infoValueRow}>
                <Truck size={14} color={COLORS.fresh[600]} />
                <Text style={styles.infoValue}>
                  {order ? formatPrice(Number(order.total_amount)) : "Confirmed"} (
                  {order?.payment_status || "paid"})
                </Text>
              </View>
            </View>

            {/* Fulfilling Vendors */}
            {order?.vendor_orders && order.vendor_orders.length > 0 ? (
              <View style={styles.vendorsBox}>
                <Text style={styles.vendorsHeader}>
                  FULFILLING GROCERY MERCHANTS (SPLIT SUB-ORDERS)
                </Text>
                {order.vendor_orders.map((vo: any) => (
                  <View key={vo.id} style={styles.vendorRow}>
                    <View style={styles.vendorTop}>
                      <View style={styles.rowLeft}>
                        <Store size={14} color={COLORS.fresh[600]} />
                        <Text style={styles.vendorName}>
                          {vo.stores?.name || "FreshMart Partner"}
                        </Text>
                      </View>
                      <View style={styles.voStatusPill}>
                        <Text style={styles.voStatusText}>{vo.status}</Text>
                      </View>
                    </View>
                    {vo.order_items && vo.order_items.length > 0 ? (
                      <Text style={styles.voItems}>
                        {vo.order_items
                          .map((it: any) => `${it.quantity}× ${it.name}`)
                          .join(", ")}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}

            <View style={styles.guaranteeBanner}>
              <ShieldCheck size={18} color={COLORS.fresh[600]} />
              <Text style={styles.guaranteeText}>
                Every piece of produce is guaranteed fresh. File an instant refund anytime from your
                Account if anything arrives below peak quality.
              </Text>
            </View>
          </View>

          <View style={styles.actions}>
            <TouchableOpacity
              onPress={() =>
                (navigation as any).reset({
                  index: 0,
                  routes: [
                    { name: "MainTabs", params: { screen: "AccountTab", params: { tab: "orders" } } },
                  ],
                })
              }
              style={styles.primaryBtn}
            >
              <Receipt size={16} color={COLORS.white} />
              <Text style={styles.primaryBtnText}>Track Order in Account</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.reset({ index: 0, routes: [{ name: "MainTabs" }] })}
              style={styles.secondaryBtn}
            >
              <Text style={styles.secondaryBtnText}>Continue Shopping</Text>
              <ArrowRight size={15} color={COLORS.slate[700]} />
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.slate[50],
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loadingText: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.slate[500],
  },
  content: {
    padding: 20,
    gap: 20,
    paddingBottom: 40,
  },
  hero: {
    alignItems: "center",
    gap: 10,
    marginTop: 12,
  },
  checkCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: COLORS.fresh[100],
    alignItems: "center",
    justifyContent: "center",
    ...SHADOWS.fresh,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.fresh[50],
    borderWidth: 1,
    borderColor: COLORS.fresh[200],
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADII.full,
  },
  statusText: {
    fontFamily: FONTS.extrabold,
    fontSize: 10.5,
    color: COLORS.fresh[800],
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  title: {
    fontFamily: FONTS.extrabold,
    fontSize: 28,
    color: COLORS.slate[900],
    letterSpacing: -0.5,
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.slate[500],
    textAlign: "center",
    lineHeight: 19,
  },
  boldOrder: {
    fontFamily: FONTS.extrabold,
    color: COLORS.slate[900],
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xxl,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    padding: 18,
    gap: 14,
    ...SHADOWS.card,
  },
  windowRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate[100],
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  windowLabel: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.slate[900],
  },
  windowPill: {
    backgroundColor: COLORS.emerald[50],
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  windowPillText: {
    fontFamily: FONTS.extrabold,
    fontSize: 11,
    color: COLORS.emerald[700],
  },
  infoBlock: {
    gap: 4,
  },
  infoLabel: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.slate[400],
  },
  infoValueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  infoValue: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.slate[800],
  },
  vendorsBox: {
    backgroundColor: COLORS.slate[50],
    borderWidth: 1,
    borderColor: COLORS.slate[100],
    borderRadius: RADII.lg,
    padding: 13,
    gap: 10,
  },
  vendorsHeader: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.slate[500],
    letterSpacing: 0.6,
  },
  vendorRow: {
    gap: 3,
  },
  vendorTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  vendorName: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.slate[800],
  },
  voStatusPill: {
    backgroundColor: COLORS.emerald[100],
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.full,
  },
  voStatusText: {
    fontFamily: FONTS.extrabold,
    fontSize: 9.5,
    color: COLORS.emerald[800],
    textTransform: "uppercase",
  },
  voItems: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.slate[500],
    paddingLeft: 20,
  },
  guaranteeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.fresh[50],
    borderWidth: 1,
    borderColor: COLORS.fresh[200],
    borderRadius: RADII.md,
    padding: 12,
  },
  guaranteeText: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.fresh[900],
    lineHeight: 16,
  },
  actions: {
    gap: 10,
  },
  primaryBtn: {
    height: 50,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.fresh[600],
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    ...SHADOWS.fresh,
  },
  primaryBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.white,
  },
  secondaryBtn: {
    height: 48,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  secondaryBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.slate[700],
  },
});
