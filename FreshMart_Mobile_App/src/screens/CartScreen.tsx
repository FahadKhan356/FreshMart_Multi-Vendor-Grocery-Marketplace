import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as Haptics from "expo-haptics";
import {
  Store,
  Trash2,
  Minus,
  Plus,
  Tag,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  X,
  ShoppingBasket,
} from "lucide-react-native";
import { RootStackParamList } from "../types";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";
import { AnimatedReveal } from "../components/AnimatedReveal";
import { useCartStore } from "../store/cartStore";
import { useAuthStore } from "../store/authStore";
import { validateCouponMobile } from "../lib/dataService";
import { formatPrice } from "../utils/format";

const TIP_OPTIONS = [0, 2, 3, 5];

export function CartScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuthStore();

  const items = useCartStore((s) => s.items);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const clearCart = useCartStore((s) => s.clearCart);
  const tipAmount = useCartStore((s) => s.tipAmount);
  const setTipAmount = useCartStore((s) => s.setTipAmount);
  const appliedCoupon = useCartStore((s) => s.appliedCoupon);
  const setAppliedCoupon = useCartStore((s) => s.setAppliedCoupon);
  const clearCoupon = useCartStore((s) => s.clearCoupon);

  const getStoreGroups = useCartStore((s) => s.getStoreGroups);
  const getSubtotal = useCartStore((s) => s.getSubtotal);
  const getDeliveryFee = useCartStore((s) => s.getDeliveryFee);
  const getServiceFee = useCartStore((s) => s.getServiceFee);
  const getDiscountAmount = useCartStore((s) => s.getDiscountAmount);
  const getTotal = useCartStore((s) => s.getTotal);

  const [promoCode, setPromoCode] = useState("");
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  const storeGroups = getStoreGroups();
  const subtotal = getSubtotal();
  const deliveryFee = getDeliveryFee();
  const serviceFee = getServiceFee();
  const discountAmount = getDiscountAmount();
  const total = getTotal();

  const handleApplyPromo = async () => {
    const code = promoCode.trim();
    if (!code) {
      setPromoError("Enter a promo code.");
      return;
    }
    setPromoLoading(true);
    setPromoError(null);
    const res = await validateCouponMobile(code, subtotal);
    if (res.ok && res.coupon) {
      setAppliedCoupon({
        code: res.coupon.code,
        discountType: res.coupon.discount_type,
        value: res.coupon.value,
        discount: res.discount,
      });
      setPromoCode("");
    } else {
      setPromoError(res.error || "Invalid promo code.");
    }
    setPromoLoading(false);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Multi-Vendor Shopping Cart</Text>
            <Text style={styles.subtitle}>
              Products from independent local shops combined into one cold-chain delivery.
            </Text>
          </View>
          {items.length > 0 ? (
            <TouchableOpacity onPress={clearCart} style={styles.clearBtn}>
              <Trash2 size={14} color={COLORS.rose[600]} />
              <Text style={styles.clearText}>Clear</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {items.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconBox}>
              <ShoppingBasket size={34} color={COLORS.slate[400]} />
            </View>
            <Text style={styles.emptyTitle}>Your basket is empty</Text>
            <Text style={styles.emptySub}>
              Explore local organic farms and artisanal bakeries to add fresh groceries to your cart.
            </Text>
            <TouchableOpacity
              onPress={() => (navigation as any).navigate("CatalogTab")}
              style={styles.browseBtn}
            >
              <Text style={styles.browseBtnText}>Browse Grocery Departments</Text>
              <ArrowRight size={15} color={COLORS.white} />
            </TouchableOpacity>
            {!user ? (
              <TouchableOpacity
                onPress={() => navigation.navigate("Login")}
                style={styles.signInSecBtn}
              >
                <Text style={styles.signInSecText}>Sign In to Account</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <View style={{ gap: 16 }}>
            {/* Store-Grouped Item Cards */}
            {storeGroups.map((group, idx) => (
              <AnimatedReveal key={group.storeId} delay={Math.min(idx * 70, 280)} distance={18}>
                <View style={styles.storeCard}>
                <View style={styles.storeHeader}>
                  <View style={styles.storeLeft}>
                    <View style={styles.storeIconWrap}>
                      <Store size={15} color={COLORS.fresh[700]} />
                    </View>
                    <Text style={styles.storeName} numberOfLines={1}>
                      {group.storeName}
                    </Text>
                  </View>
                  <View style={styles.commissionPill}>
                    <Text style={styles.commissionText}>Sub-Order (8% Fee)</Text>
                  </View>
                </View>

                <View style={styles.itemsList}>
                  {group.items.map((item) => (
                    <View key={item.id} style={styles.itemRow}>
                      <TouchableOpacity
                        onPress={() =>
                          navigation.navigate("ProductDetail", { productId: item.id })
                        }
                      >
                        <Image source={{ uri: item.image }} style={styles.itemImg} />
                      </TouchableOpacity>

                      <View style={{ flex: 1 }}>
                        <View style={styles.itemTop}>
                          <Text style={styles.itemName} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={styles.itemTotal}>
                            {formatPrice(item.price * item.quantity)}
                          </Text>
                        </View>
                        <Text style={styles.itemMeta}>
                          {item.unit} {item.organic ? "• Organic" : ""}
                        </Text>

                        <View style={styles.itemControls}>
                          <View style={styles.stepper}>
                            <TouchableOpacity
                              onPress={() => {
                                Haptics.selectionAsync().catch(() => {});
                                updateQuantity(item.id, item.quantity - 1);
                              }}
                              style={styles.stepBtn}
                            >
                              <Minus size={13} color={COLORS.slate[700]} />
                            </TouchableOpacity>
                            <Text style={styles.stepQty}>{item.quantity}</Text>
                            <TouchableOpacity
                              onPress={() => {
                                Haptics.selectionAsync().catch(() => {});
                                updateQuantity(item.id, item.quantity + 1);
                              }}
                              style={styles.stepBtn}
                            >
                              <Plus size={13} color={COLORS.slate[700]} />
                            </TouchableOpacity>
                          </View>

                          <TouchableOpacity
                            onPress={() => removeItem(item.id)}
                            style={styles.trashBtn}
                          >
                            <Trash2 size={16} color={COLORS.slate[400]} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>

                <View style={styles.storeSubtotalRow}>
                  <Text style={styles.storeSubtotalLabel}>Store Subtotal</Text>
                  <Text style={styles.storeSubtotalVal}>{formatPrice(group.subtotal)}</Text>
                </View>
                </View>
              </AnimatedReveal>
            ))}

            {/* Order Summary Card */}
            <AnimatedReveal delay={160} distance={20}>
              <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Order Summary</Text>

              <View style={styles.breakdown}>
                <View style={styles.line}>
                  <Text style={styles.lineLabel}>Items Subtotal</Text>
                  <Text style={styles.lineVal}>{formatPrice(subtotal)}</Text>
                </View>
                <View style={styles.line}>
                  <Text style={styles.lineLabel}>
                    Multi-Vendor Delivery ({storeGroups.length}{" "}
                    {storeGroups.length === 1 ? "Store" : "Stores"})
                  </Text>
                  <Text style={styles.lineVal}>{formatPrice(deliveryFee)}</Text>
                </View>
                <View style={styles.line}>
                  <Text style={styles.lineLabel}>Cold-Chain Service Fee (5%)</Text>
                  <Text style={styles.lineVal}>{formatPrice(serviceFee)}</Text>
                </View>
                {appliedCoupon && discountAmount > 0 ? (
                  <View style={styles.line}>
                    <View style={styles.promoAppliedLeft}>
                      <Text style={styles.discountLabel}>Promo ({appliedCoupon.code})</Text>
                      <TouchableOpacity onPress={clearCoupon}>
                        <X size={13} color={COLORS.emerald[700]} />
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.discountVal}>-{formatPrice(discountAmount)}</Text>
                  </View>
                ) : null}
              </View>

              {/* Courier Partner Tip Selector */}
              <View style={styles.tipSection}>
                <Text style={styles.tipTitle}>Courier Partner Tip</Text>
                <View style={styles.tipGrid}>
                  {TIP_OPTIONS.map((amt) => {
                    const active = tipAmount === amt;
                    return (
                      <TouchableOpacity
                        key={amt}
                        onPress={() => setTipAmount(amt)}
                        style={[styles.tipPill, active && styles.tipPillActive]}
                      >
                        <Text style={[styles.tipText, active && styles.tipTextActive]}>
                          ${amt.toFixed(2)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Estimated Total */}
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Estimated Total</Text>
                <Text style={styles.totalVal}>{formatPrice(total)}</Text>
              </View>

              {/* Promo Code Input */}
              <View style={{ gap: 8 }}>
                <View style={styles.promoRow}>
                  <View style={styles.promoInputBox}>
                    <Tag size={14} color={COLORS.slate[400]} />
                    <TextInput
                      value={promoCode}
                      onChangeText={setPromoCode}
                      placeholder="PROMO CODE (E.G. FRESH10)"
                      placeholderTextColor={COLORS.slate[400]}
                      autoCapitalize="characters"
                      style={styles.promoInput}
                    />
                  </View>
                  <TouchableOpacity
                    onPress={handleApplyPromo}
                    disabled={promoLoading}
                    style={styles.applyBtn}
                  >
                    {promoLoading ? (
                      <ActivityIndicator size="small" color={COLORS.white} />
                    ) : (
                      <Text style={styles.applyText}>Apply</Text>
                    )}
                  </TouchableOpacity>
                </View>

                {promoError ? (
                  <View style={styles.promoMsgRow}>
                    <AlertCircle size={13} color={COLORS.rose[600]} />
                    <Text style={[styles.promoMsg, { color: COLORS.rose[600] }]}>{promoError}</Text>
                  </View>
                ) : null}
                {appliedCoupon && !promoError ? (
                  <View style={styles.promoMsgRow}>
                    <CheckCircle2 size={13} color={COLORS.emerald[700]} />
                    <Text style={[styles.promoMsg, { color: COLORS.emerald[700] }]}>
                      Code {appliedCoupon.code} applied!
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Guest Auth Warning */}
              {!user ? (
                <View style={styles.guestWarn}>
                  <AlertCircle size={15} color={COLORS.amber[600]} />
                  <Text style={styles.guestWarnText}>
                    Please sign in to your customer account to place this order.
                  </Text>
                </View>
              ) : null}

              {/* Checkout CTA */}
              <TouchableOpacity
                onPress={() => {
                  if (!user) {
                    navigation.navigate("Login", { redirectTo: "Checkout" });
                  } else {
                    navigation.navigate("Checkout");
                  }
                }}
                activeOpacity={0.9}
                style={styles.checkoutBtn}
              >
                <Text style={styles.checkoutBtnText}>
                  {!user ? "Sign In to Express Checkout" : "Proceed to Express Checkout"}
                </Text>
                <ArrowRight size={17} color={COLORS.white} />
              </TouchableOpacity>

              <Text style={styles.guaranteeNote}>
                Backed by FreshMart&apos;s 100% Guaranteed Freshness Policy.
              </Text>
              </View>
            </AnimatedReveal>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  header: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate[100],
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  title: {
    fontFamily: FONTS.extrabold,
    fontSize: 20,
    color: COLORS.slate[900],
    letterSpacing: -0.3,
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.slate[500],
    marginTop: 2,
  },
  clearBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.rose[50],
  },
  clearText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.rose[600],
  },
  content: {
    flexGrow: 1,
    backgroundColor: COLORS.slate[50],
    padding: 16,
    paddingBottom: 36,
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xxl,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    padding: 30,
    alignItems: "center",
    gap: 12,
    marginTop: 24,
  },
  emptyIconBox: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.slate[100],
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.slate[900],
  },
  emptySub: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.slate[500],
    textAlign: "center",
    lineHeight: 18,
  },
  browseBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: COLORS.fresh[600],
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: RADII.md,
    width: "100%",
    marginTop: 4,
    ...SHADOWS.fresh,
  },
  browseBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.white,
  },
  signInSecBtn: {
    backgroundColor: COLORS.slate[100],
    paddingVertical: 12,
    borderRadius: RADII.md,
    width: "100%",
    alignItems: "center",
  },
  signInSecText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.slate[700],
  },
  storeCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xxl,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    padding: 16,
    ...SHADOWS.card,
  },
  storeHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate[100],
    gap: 8,
  },
  storeLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  storeIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: COLORS.fresh[100],
    alignItems: "center",
    justifyContent: "center",
  },
  storeName: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.slate[900],
    flex: 1,
  },
  commissionPill: {
    backgroundColor: COLORS.emerald[50],
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.full,
  },
  commissionText: {
    fontFamily: FONTS.semibold,
    fontSize: 10,
    color: COLORS.emerald[700],
  },
  itemsList: {
    gap: 14,
    paddingVertical: 14,
  },
  itemRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  itemImg: {
    width: 60,
    height: 60,
    borderRadius: RADII.md,
    backgroundColor: COLORS.slate[100],
  },
  itemTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  itemName: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.slate[900],
  },
  itemTotal: {
    fontFamily: FONTS.extrabold,
    fontSize: 13.5,
    color: COLORS.slate[900],
  },
  itemMeta: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.slate[400],
    marginTop: 2,
  },
  itemControls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.slate[50],
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    borderRadius: RADII.md,
  },
  stepBtn: {
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  stepQty: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.slate[800],
    paddingHorizontal: 8,
  },
  trashBtn: {
    padding: 6,
  },
  storeSubtotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
  },
  storeSubtotalLabel: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.slate[500],
  },
  storeSubtotalVal: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.slate[900],
  },
  summaryCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xxl,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    padding: 18,
    gap: 14,
    ...SHADOWS.card,
  },
  summaryTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 16.5,
    color: COLORS.slate[900],
  },
  breakdown: {
    gap: 8,
  },
  line: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  lineLabel: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.slate[500],
  },
  lineVal: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.slate[800],
  },
  promoAppliedLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  discountLabel: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.emerald[700],
  },
  discountVal: {
    fontFamily: FONTS.extrabold,
    fontSize: 12.5,
    color: COLORS.emerald[700],
  },
  tipSection: {
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
  },
  tipTitle: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.slate[700],
  },
  tipGrid: {
    flexDirection: "row",
    gap: 8,
  },
  tipPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    alignItems: "center",
  },
  tipPillActive: {
    borderColor: COLORS.fresh[600],
    backgroundColor: COLORS.fresh[50],
  },
  tipText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.slate[600],
  },
  tipTextActive: {
    color: COLORS.fresh[700],
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
  },
  totalLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.slate[900],
  },
  totalVal: {
    fontFamily: FONTS.extrabold,
    fontSize: 21,
    color: COLORS.fresh[600],
  },
  promoRow: {
    flexDirection: "row",
    gap: 8,
  },
  promoInputBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: COLORS.slate[100],
    borderRadius: RADII.md,
    paddingHorizontal: 11,
    height: 42,
  },
  promoInput: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 11.5,
    color: COLORS.slate[900],
  },
  applyBtn: {
    backgroundColor: COLORS.slate[900],
    paddingHorizontal: 16,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
  },
  applyText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.white,
  },
  promoMsgRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  promoMsg: {
    fontFamily: FONTS.semibold,
    fontSize: 11.5,
  },
  guestWarn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.amber[50],
    borderWidth: 1,
    borderColor: COLORS.amber[200],
    borderRadius: RADII.md,
    padding: 11,
  },
  guestWarnText: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 11.5,
    color: COLORS.amber[800],
  },
  checkoutBtn: {
    height: 52,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.fresh[600],
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    ...SHADOWS.fresh,
  },
  checkoutBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    color: COLORS.white,
  },
  guaranteeNote: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.slate[400],
    textAlign: "center",
  },
});
