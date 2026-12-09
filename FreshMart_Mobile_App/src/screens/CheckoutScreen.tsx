import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import * as WebBrowser from "expo-web-browser";
import {
  ArrowLeft,
  MapPin,
  Map,
  Clock,
  CreditCard,
  Banknote,
  Store,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  Edit3,
  Check,
} from "lucide-react-native";
import { CustomerAddress, RootStackParamList } from "../types";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";
import { LocationPickerModal, PickedLocation } from "../components/LocationPickerModal";
import { useAuthStore } from "../store/authStore";
import { useCartStore } from "../store/cartStore";
import {
  createOrderMobile,
  getCustomerAddresses,
  syncStripeSessionMobile,
} from "../lib/dataService";
import { formatPrice } from "../utils/format";

type Props = NativeStackScreenProps<RootStackParamList, "Checkout">;

const DELIVERY_SLOTS = [
  {
    id: "express-30",
    label: "30-Min Rapid Express",
    sub: "Direct courier dispatch",
    badge: "Fastest",
    baseFee: 2.99,
  },
  {
    id: "afternoon",
    label: "Today, 2:00 PM – 4:00 PM",
    sub: "Eco green consolidated",
    badge: "Scheduled",
    baseFee: 1.99,
  },
  {
    id: "evening",
    label: "Tonight, 6:00 PM – 8:00 PM",
    sub: "Evening dinner batch",
    badge: "Scheduled",
    baseFee: 1.99,
  },
];

export function CheckoutScreen({ navigation }: Props) {
  const { user } = useAuthStore();
  const items = useCartStore((s) => s.items);
  const tipAmount = useCartStore((s) => s.tipAmount);
  const appliedCoupon = useCartStore((s) => s.appliedCoupon);
  const getSubtotal = useCartStore((s) => s.getSubtotal);
  const getServiceFee = useCartStore((s) => s.getServiceFee);
  const getDiscountAmount = useCartStore((s) => s.getDiscountAmount);
  const getStoreGroups = useCartStore((s) => s.getStoreGroups);
  const clearCart = useCartStore((s) => s.clearCart);

  const [selectedWindow, setSelectedWindow] = useState("express-30");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "cod">("card");
  const [instructions, setInstructions] = useState("");
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [editingAddress, setEditingAddress] = useState(false);
  const [address, setAddress] = useState({
    fullName: user?.fullName || "",
    phone: user?.phone || "",
    address: "",
    apartment: "",
    city: "",
    state: "",
    zipCode: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mapPickerOpen, setMapPickerOpen] = useState(false);

  const handleLocationPicked = (loc: PickedLocation) => {
    setAddress((prev) => ({
      ...prev,
      address: loc.address,
      city: loc.city || prev.city,
      state: loc.state || prev.state,
      zipCode: loc.zipCode || prev.zipCode,
    }));
    setEditingAddress(true);
  };

  useEffect(() => {
    if (!user) {
      navigation.replace("Login", { redirectTo: "Checkout" });
      return;
    }
    getCustomerAddresses(user.id).then((addrs) => {
      setSavedAddresses(addrs);
      if (addrs.length > 0) {
        const def = addrs.find((a) => a.is_default) || addrs[0];
        setAddress({
          fullName: def.full_name,
          phone: def.phone,
          address: def.address,
          apartment: def.apartment || "",
          city: def.city,
          state: def.state,
          zipCode: def.zip_code,
        });
        if (def.instructions) setInstructions(def.instructions);
      } else {
        setEditingAddress(true);
      }
    });
  }, [user, navigation]);

  const storeGroups = getStoreGroups();
  const subtotal = getSubtotal();
  const slot = DELIVERY_SLOTS.find((s) => s.id === selectedWindow) || DELIVERY_SLOTS[0];
  const deliveryFee =
    storeGroups.length === 0
      ? 0
      : Math.round((slot.baseFee + Math.max(0, storeGroups.length - 1) * 1.5) * 100) / 100;
  const serviceFee = getServiceFee();
  const discountAmount = getDiscountAmount();
  const total =
    subtotal === 0
      ? 0
      : Math.max(
          0,
          Math.round((subtotal + deliveryFee + serviceFee + (tipAmount || 0) - discountAmount) * 100) /
            100
        );

  const handleSelectSavedAddress = (a: CustomerAddress) => {
    setAddress({
      fullName: a.full_name,
      phone: a.phone,
      address: a.address,
      apartment: a.apartment || "",
      city: a.city,
      state: a.state,
      zipCode: a.zip_code,
    });
    if (a.instructions) setInstructions(a.instructions);
    setEditingAddress(false);
  };

  const handlePlaceOrder = async () => {
    if (items.length === 0) {
      setErrorMessage("Your cart is empty. Please add items before checking out.");
      return;
    }
    if (
      !address.fullName.trim() ||
      !address.phone.trim() ||
      !address.address.trim() ||
      !address.city.trim() ||
      !address.state.trim() ||
      !address.zipCode.trim()
    ) {
      setErrorMessage("Please complete all required delivery address fields.");
      setEditingAddress(true);
      return;
    }
    if (address.zipCode.trim().length < 4) {
      setErrorMessage("Please enter a valid ZIP / Postal code (at least 4 characters, e.g. 11201).");
      setEditingAddress(true);
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const result = await createOrderMobile({
        customerId: user?.id,
        customerEmail: user?.email,
        couponCode: appliedCoupon?.code,
        paymentMethod,
        deliveryFeeOverride: deliveryFee,
        shippingAddress: address,
        deliveryWindow: slot.label,
        deliveryInstructions: instructions,
        tipAmount,
        items: items.map((i) => ({
          id: i.id,
          name: i.name,
          price: i.price,
          quantity: i.quantity,
          unit: i.unit,
          storeId: i.storeId,
          storeName: i.storeName,
          image: i.image,
        })),
      });

      if (result.checkoutUrl && paymentMethod === "card") {
        await WebBrowser.openBrowserAsync(result.checkoutUrl);
        if (result.sessionId) {
          await syncStripeSessionMobile(result.sessionId);
        }
      }

      clearCart();
      navigation.replace("OrderSuccess", {
        orderId: result.orderId,
        orderNumber: result.orderNumber,
        mode: result.mode || paymentMethod,
      });
    } catch (err: any) {
      let msg = err?.message || "Failed to place order. Please check your connection.";
      if (typeof msg === "string" && msg.trim().startsWith("[")) {
        try {
          const parsed = JSON.parse(msg);
          if (Array.isArray(parsed) && parsed[0]?.message) {
            msg = parsed.map((i: any) => i.message).filter(Boolean).join(" • ");
          }
        } catch {
          // keep original
        }
      }
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={20} color={COLORS.slate[800]} />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>Multi-Vendor Checkout</Text>
          <Text style={styles.headerSub}>1 unified cold-chain delivery</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {errorMessage ? (
            <View style={styles.errorBox}>
              <AlertCircle size={16} color={COLORS.rose[600]} />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {/* 1. Delivery Destination */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleRow}>
                <MapPin size={16} color={COLORS.fresh[600]} />
                <Text style={styles.cardTitle}>1. Delivery Destination</Text>
              </View>
              <TouchableOpacity
                onPress={() => setEditingAddress((v) => !v)}
                style={styles.editLink}
              >
                <Edit3 size={13} color={COLORS.fresh[600]} />
                <Text style={styles.editLinkText}>{editingAddress ? "Done" : "Edit"}</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={() => setMapPickerOpen(true)}
              activeOpacity={0.85}
              style={styles.mapPickBtn}
            >
              <Map size={16} color={COLORS.fresh[700]} />
              <Text style={styles.mapPickText}>Pick Location on OpenStreetMap</Text>
              <ArrowRight size={14} color={COLORS.fresh[700]} />
            </TouchableOpacity>

            {savedAddresses.length > 0 && !editingAddress ? (
              <View style={{ gap: 8 }}>
                {savedAddresses.map((a) => {
                  const active = address.address === a.address && address.zipCode === a.zip_code;
                  return (
                    <TouchableOpacity
                      key={a.id}
                      onPress={() => handleSelectSavedAddress(a)}
                      style={[styles.addrOption, active && styles.addrOptionActive]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.addrLabel}>
                          {a.label} {a.is_default ? "• Default" : ""}
                        </Text>
                        <Text style={styles.addrLine}>
                          {a.address}
                          {a.apartment ? `, ${a.apartment}` : ""}
                        </Text>
                        <Text style={styles.addrMeta}>
                          {a.city}, {a.state} {a.zip_code} • {a.phone}
                        </Text>
                      </View>
                      {active ? <Check size={16} color={COLORS.fresh[600]} /> : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                <TextInput
                  value={address.fullName}
                  onChangeText={(t) => setAddress({ ...address, fullName: t })}
                  placeholder="Recipient Full Name *"
                  placeholderTextColor={COLORS.slate[400]}
                  style={styles.input}
                />
                <TextInput
                  value={address.phone}
                  onChangeText={(t) => setAddress({ ...address, phone: t })}
                  placeholder="Phone Number *"
                  placeholderTextColor={COLORS.slate[400]}
                  keyboardType="phone-pad"
                  style={styles.input}
                />
                <TextInput
                  value={address.address}
                  onChangeText={(t) => setAddress({ ...address, address: t })}
                  placeholder="Street Address *"
                  placeholderTextColor={COLORS.slate[400]}
                  style={styles.input}
                />
                <View style={styles.row2}>
                  <TextInput
                    value={address.apartment}
                    onChangeText={(t) => setAddress({ ...address, apartment: t })}
                    placeholder="Apt / Suite"
                    placeholderTextColor={COLORS.slate[400]}
                    style={[styles.input, { flex: 1 }]}
                  />
                  <TextInput
                    value={address.city}
                    onChangeText={(t) => setAddress({ ...address, city: t })}
                    placeholder="City *"
                    placeholderTextColor={COLORS.slate[400]}
                    style={[styles.input, { flex: 1 }]}
                  />
                </View>
                <View style={styles.row2}>
                  <TextInput
                    value={address.state}
                    onChangeText={(t) => setAddress({ ...address, state: t })}
                    placeholder="State *"
                    placeholderTextColor={COLORS.slate[400]}
                    style={[styles.input, { flex: 1 }]}
                  />
                  <TextInput
                    value={address.zipCode}
                    onChangeText={(t) => setAddress({ ...address, zipCode: t })}
                    placeholder="ZIP Code *"
                    placeholderTextColor={COLORS.slate[400]}
                    style={[styles.input, { flex: 1 }]}
                  />
                </View>
              </View>
            )}

            <View style={{ gap: 5 }}>
              <Text style={styles.fieldLabel}>Drop-off Instructions (Optional)</Text>
              <TextInput
                value={instructions}
                onChangeText={setInstructions}
                placeholder="e.g. Leave with doorman, ring bell 4B..."
                placeholderTextColor={COLORS.slate[400]}
                style={styles.input}
              />
            </View>
          </View>

          {/* 2. Delivery Speed & Time Slot */}
          <View style={styles.card}>
            <View style={styles.cardTitleRow}>
              <Clock size={16} color={COLORS.fresh[600]} />
              <Text style={styles.cardTitle}>2. Delivery Speed &amp; Time Slot</Text>
            </View>

            <View style={{ gap: 9 }}>
              {DELIVERY_SLOTS.map((s) => {
                const active = selectedWindow === s.id;
                return (
                  <TouchableOpacity
                    key={s.id}
                    onPress={() => setSelectedWindow(s.id)}
                    style={[styles.radioCard, active && styles.radioCardActive]}
                  >
                    <View style={styles.radioCircle}>
                      {active ? <View style={styles.radioDot} /> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.slotHeader}>
                        <Text style={styles.radioTitle}>{s.label}</Text>
                        <View
                          style={[
                            styles.slotBadge,
                            s.badge === "Fastest" && { backgroundColor: COLORS.fresh[100] },
                          ]}
                        >
                          <Text
                            style={[
                              styles.slotBadgeText,
                              s.badge === "Fastest" && { color: COLORS.fresh[700] },
                            ]}
                          >
                            {s.badge}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.radioSub}>{s.sub}</Text>
                    </View>
                    <Text style={styles.slotFee}>${s.baseFee.toFixed(2)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* 3. Payment Method */}
          <View style={styles.card}>
            <View style={styles.cardTitleRow}>
              <CreditCard size={16} color={COLORS.fresh[600]} />
              <Text style={styles.cardTitle}>3. Payment Method</Text>
            </View>

            <View style={{ gap: 9 }}>
              <TouchableOpacity
                onPress={() => setPaymentMethod("card")}
                style={[styles.radioCard, paymentMethod === "card" && styles.radioCardActive]}
              >
                <View style={styles.radioCircle}>
                  {paymentMethod === "card" ? <View style={styles.radioDot} /> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.radioTitle}>Credit / Debit Card (Stripe)</Text>
                  <Text style={styles.radioSub}>Encrypted Stripe Checkout confirmation</Text>
                </View>
                <CreditCard size={18} color={COLORS.slate[400]} />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setPaymentMethod("cod")}
                style={[styles.radioCard, paymentMethod === "cod" && styles.radioCardActive]}
              >
                <View style={styles.radioCircle}>
                  {paymentMethod === "cod" ? <View style={styles.radioDot} /> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.radioTitle}>Cash on Delivery</Text>
                  <Text style={styles.radioSub}>Pay courier upon refrigerated drop-off</Text>
                </View>
                <Banknote size={18} color={COLORS.slate[400]} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Multi-Vendor Splitting Preview */}
          <View style={styles.card}>
            <View style={styles.cardTitleRow}>
              <Store size={16} color={COLORS.fresh[600]} />
              <Text style={styles.cardTitle}>
                Multi-Vendor Order Splitting ({storeGroups.length} Shops)
              </Text>
            </View>
            <View style={{ gap: 8 }}>
              {storeGroups.map((g) => (
                <View key={g.storeId} style={styles.splitRow}>
                  <Text style={styles.splitName}>
                    {g.storeName} ({g.items.length} items)
                  </Text>
                  <Text style={styles.splitVal}>{formatPrice(g.subtotal)}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Payment Breakdown & CTA */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Payment Breakdown</Text>
            <View style={{ gap: 7 }}>
              <View style={styles.line}>
                <Text style={styles.lineLabel}>Groceries ({items.length} items)</Text>
                <Text style={styles.lineVal}>{formatPrice(subtotal)}</Text>
              </View>
              <View style={styles.line}>
                <Text style={styles.lineLabel}>Rapid Multi-Vendor Delivery</Text>
                <Text style={styles.lineVal}>{formatPrice(deliveryFee)}</Text>
              </View>
              <View style={styles.line}>
                <Text style={styles.lineLabel}>Courier Tip</Text>
                <Text style={styles.lineVal}>{formatPrice(tipAmount || 0)}</Text>
              </View>
              <View style={styles.line}>
                <Text style={styles.lineLabel}>Cold-Chain Service Fee (5%)</Text>
                <Text style={styles.lineVal}>{formatPrice(serviceFee)}</Text>
              </View>
              {discountAmount > 0 ? (
                <View style={styles.line}>
                  <Text style={[styles.lineLabel, { color: COLORS.emerald[700] }]}>
                    Promo ({appliedCoupon?.code})
                  </Text>
                  <Text style={[styles.lineVal, { color: COLORS.emerald[700] }]}>
                    -{formatPrice(discountAmount)}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total Amount</Text>
              <Text style={styles.totalVal}>{formatPrice(total)}</Text>
            </View>

            <TouchableOpacity
              onPress={handlePlaceOrder}
              disabled={submitting}
              activeOpacity={0.9}
              style={[styles.placeBtn, submitting && { opacity: 0.7 }]}
            >
              {submitting ? (
                <ActivityIndicator color={COLORS.white} size="small" />
              ) : (
                <>
                  <Text style={styles.placeBtnText}>Authorize &amp; Place Order</Text>
                  <ArrowRight size={17} color={COLORS.white} />
                </>
              )}
            </TouchableOpacity>

            <View style={styles.guaranteeBox}>
              <ShieldCheck size={15} color={COLORS.fresh[600]} />
              <Text style={styles.guaranteeText}>
                Zero Risk: Covered by 100% Instant Freshness Refund
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <LocationPickerModal
        visible={mapPickerOpen}
        onClose={() => setMapPickerOpen(false)}
        onConfirm={handleLocationPicked}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate[100],
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.slate[100],
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.slate[900],
  },
  headerSub: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.slate[500],
  },
  content: {
    backgroundColor: COLORS.slate[50],
    padding: 16,
    gap: 16,
    paddingBottom: 38,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.rose[50],
    borderWidth: 1,
    borderColor: COLORS.rose[200],
    borderRadius: RADII.md,
    padding: 12,
  },
  errorText: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.rose[800],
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
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  cardTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.slate[900],
  },
  editLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  editLinkText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.fresh[600],
  },
  mapPickBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.fresh[50],
    borderWidth: 1,
    borderColor: COLORS.fresh[200],
    borderRadius: RADII.md,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 8,
  },
  mapPickText: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.fresh[800],
  },
  addrOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
  },
  addrOptionActive: {
    borderColor: COLORS.fresh[600],
    backgroundColor: COLORS.fresh[50],
  },
  addrLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.fresh[700],
    textTransform: "uppercase",
  },
  addrLine: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.slate[900],
    marginTop: 2,
  },
  addrMeta: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.slate[500],
    marginTop: 2,
  },
  fieldLabel: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.slate[600],
  },
  input: {
    backgroundColor: COLORS.slate[50],
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    height: 44,
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.slate[900],
  },
  row2: {
    flexDirection: "row",
    gap: 10,
  },
  radioCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    padding: 13,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
  },
  radioCardActive: {
    borderColor: COLORS.fresh[600],
    backgroundColor: COLORS.fresh[50],
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: COLORS.fresh[600],
    alignItems: "center",
    justifyContent: "center",
  },
  radioDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.fresh[600],
  },
  slotHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  radioTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.slate[900],
  },
  slotBadge: {
    backgroundColor: COLORS.slate[100],
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  slotBadgeText: {
    fontFamily: FONTS.extrabold,
    fontSize: 9.5,
    color: COLORS.slate[600],
    textTransform: "uppercase",
  },
  radioSub: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.slate[500],
    marginTop: 2,
  },
  slotFee: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.slate[900],
  },
  splitRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: COLORS.slate[50],
    padding: 11,
    borderRadius: RADII.md,
  },
  splitName: {
    fontFamily: FONTS.semibold,
    fontSize: 12.5,
    color: COLORS.slate[700],
  },
  splitVal: {
    fontFamily: FONTS.extrabold,
    fontSize: 12.5,
    color: COLORS.slate[900],
  },
  line: {
    flexDirection: "row",
    justifyContent: "space-between",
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
    fontSize: 22,
    color: COLORS.fresh[600],
  },
  placeBtn: {
    height: 52,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.fresh[600],
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    ...SHADOWS.fresh,
  },
  placeBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    color: COLORS.white,
  },
  guaranteeBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.slate[50],
    paddingVertical: 10,
    borderRadius: RADII.md,
  },
  guaranteeText: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.slate[600],
  },
});
