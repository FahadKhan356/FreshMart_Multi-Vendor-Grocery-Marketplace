import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import {
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Camera,
  Image as ImageIcon,
  X,
  Check,
} from "lucide-react-native";
import { RootStackParamList } from "../types";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";
import { useAuthStore } from "../store/authStore";
import {
  getCustomerOrdersWithTracking,
  getCustomerRefundClaims,
  submitRefundClaimMobile,
} from "../lib/dataService";
import { formatPrice } from "../utils/format";

type Props = NativeStackScreenProps<RootStackParamList, "Refunds">;

const REASONS = [
  { id: "damaged_goods", title: "Bruised / Damaged" },
  { id: "poor_quality", title: "Poor Freshness / Warm" },
  { id: "missing_item", title: "Item Missing in Bag" },
  { id: "expired_product", title: "Expired / Near Expiry" },
  { id: "wrong_item", title: "Wrong Item Sent" },
  { id: "order_not_delivered", title: "Order Not Delivered" },
] as const;

export function RefundsScreen({ navigation, route }: Props) {
  const preselectedOrderId = route.params?.orderId;
  const { user } = useAuthStore();

  const [orders, setOrders] = useState<any[]>([]);
  const [claims, setClaims] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedOrderId, setSelectedOrderId] = useState<string>("");
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [selectedReason, setSelectedReason] = useState<string>("damaged_goods");
  const [notes, setNotes] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [claimResult, setClaimResult] = useState<{ claimNumber: string; amount: number } | null>(
    null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [ords, pastClaims] = await Promise.all([
        getCustomerOrdersWithTracking(user.id),
        getCustomerRefundClaims(user.id),
      ]);
      setOrders(ords);
      setClaims(pastClaims);
      if (ords.length > 0) {
        const match = preselectedOrderId
          ? ords.find((o: any) => o.id === preselectedOrderId)
          : ords[0];
        setSelectedOrderId((match || ords[0]).id);
      }
    } finally {
      setLoading(false);
    }
  }, [user?.id, preselectedOrderId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const currentOrder = orders.find((o) => o.id === selectedOrderId);
  const orderItems: Array<{
    id: string;
    name: string;
    quantity: number;
    totalPrice: number;
    storeId: string;
    storeName: string;
    vendorOrderId: string;
  }> = [];

  if (currentOrder) {
    for (const vo of currentOrder.vendor_orders || []) {
      for (const it of vo.order_items || []) {
        orderItems.push({
          id: it.id,
          name: it.name,
          quantity: it.quantity,
          totalPrice: Number(it.total_price),
          storeId: vo.store_id,
          storeName: vo.stores?.name || "Partner Store",
          vendorOrderId: vo.id,
        });
      }
    }
  }

  const toggleItem = (id: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const refundTotal = orderItems
    .filter((i) => selectedItemIds.includes(i.id))
    .reduce((sum, i) => sum + i.totalPrice, 0);

  const pickImage = async (fromCamera: boolean) => {
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!perm.granted) {
        Alert.alert(
          "Permission Needed",
          `Please enable ${fromCamera ? "camera" : "photo library"} access to attach produce evidence.`
        );
        return;
      }

      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            quality: 0.6,
            base64: true,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 0.6,
            base64: true,
          });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setPhotoUri(asset.uri);
        if (asset.base64) {
          setPhotoDataUrl(`data:image/jpeg;base64,${asset.base64}`);
        }
      }
    } catch {
      setErrorMessage("Could not open camera/gallery.");
    }
  };

  const handleSubmit = async () => {
    if (!currentOrder) {
      setErrorMessage("Please select an order.");
      return;
    }
    if (selectedItemIds.length === 0) {
      setErrorMessage("Please select at least one item for refund.");
      return;
    }
    if (notes.trim().length < 10) {
      setErrorMessage("Please provide at least 10 characters explaining the issue.");
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const chosen = orderItems.filter((i) => selectedItemIds.includes(i.id));
      const res = await submitRefundClaimMobile({
        customerId: user?.id,
        orderId: currentOrder.id,
        vendorOrderId: chosen[0]?.vendorOrderId,
        storeId: chosen[0]?.storeId,
        reason: selectedReason,
        additionalDetails: notes.trim(),
        imageUrl: photoDataUrl || undefined,
        items: chosen.map((i) => ({
          orderItemId: i.id,
          name: i.name,
          quantity: i.quantity,
          amount: i.totalPrice,
        })),
      });

      setClaimResult({ claimNumber: res.claimNumber, amount: res.amount || refundTotal });
      setSelectedItemIds([]);
      setNotes("");
      setPhotoUri(null);
      setPhotoDataUrl(null);
      if (user?.id) {
        const refreshed = await getCustomerRefundClaims(user.id);
        setClaims(refreshed);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to submit refund claim.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.topHeader}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={20} color={COLORS.slate[800]} />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>Freshness Guarantee</Text>
          <Text style={styles.headerSub}>Refund &amp; Return Support Center</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Hero Banner */}
        <LinearGradient
          colors={[COLORS.emerald[900], COLORS.emerald[800], COLORS.slate[900]]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroPill}>
            <ShieldCheck size={14} color={COLORS.emerald[400]} />
            <Text style={styles.heroPillText}>100% INSTANT FRESHNESS GUARANTEE</Text>
          </View>
          <Text style={styles.heroTitle}>Refund &amp; Return Center</Text>
          <Text style={styles.heroDesc}>
            If any grocery item arrived bruised, overripe, warm, or missing, submit a claim below —
            no return shipping required.
          </Text>
        </LinearGradient>

        {/* Claim Form Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Submit Quality Guarantee Claim</Text>

          {errorMessage ? (
            <View style={styles.errorBox}>
              <AlertCircle size={15} color={COLORS.rose[600]} />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={COLORS.fresh[600]} />
              <Text style={styles.mutedText}>Loading your recent orders...</Text>
            </View>
          ) : claimResult ? (
            <View style={styles.successBox}>
              <CheckCircle2 size={44} color={COLORS.fresh[600]} />
              <Text style={styles.successTitle}>
                Refund Claim #{claimResult.claimNumber} Submitted
              </Text>
              <Text style={styles.successSub}>
                {formatPrice(claimResult.amount)} has been sent to our operations desk for fast
                review and Stripe reimbursement.
              </Text>
              <TouchableOpacity
                onPress={() => setClaimResult(null)}
                style={styles.anotherBtn}
              >
                <Text style={styles.anotherBtnText}>Submit Another Claim</Text>
              </TouchableOpacity>
            </View>
          ) : orders.length === 0 ? (
            <Text style={styles.mutedText}>
              You don&apos;t have any orders eligible for a refund claim yet.
            </Text>
          ) : (
            <View style={{ gap: 16 }}>
              {/* Step 1: Select Order */}
              <View style={{ gap: 7 }}>
                <Text style={styles.stepLabel}>1. SELECT RECENT ORDER</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {orders.map((o) => {
                    const active = o.id === selectedOrderId;
                    return (
                      <TouchableOpacity
                        key={o.id}
                        onPress={() => {
                          setSelectedOrderId(o.id);
                          setSelectedItemIds([]);
                        }}
                        style={[styles.orderChip, active && styles.orderChipActive]}
                      >
                        <Text style={[styles.orderChipNum, active && { color: COLORS.white }]}>
                          #{o.order_number}
                        </Text>
                        <Text
                          style={[
                            styles.orderChipMeta,
                            active && { color: COLORS.fresh[100] },
                          ]}
                        >
                          {formatPrice(Number(o.total_amount))} •{" "}
                          {new Date(o.created_at).toLocaleDateString()}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Step 2: Select Items */}
              <View style={{ gap: 7 }}>
                <Text style={styles.stepLabel}>2. WHICH ITEM(S) NEED QUALITY ATTENTION?</Text>
                {orderItems.map((item) => {
                  const checked = selectedItemIds.includes(item.id);
                  return (
                    <TouchableOpacity
                      key={item.id}
                      onPress={() => toggleItem(item.id)}
                      style={[styles.itemCheckRow, checked && styles.itemCheckRowActive]}
                    >
                      <View style={[styles.checkbox, checked && styles.checkboxActive]}>
                        {checked ? <Check size={12} color={COLORS.white} /> : null}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemName}>
                          {item.name} (×{item.quantity})
                        </Text>
                        <Text style={styles.itemSub}>{item.storeName}</Text>
                      </View>
                      <Text
                        style={[
                          styles.itemRefundAmt,
                          checked && { color: COLORS.fresh[700] },
                        ]}
                      >
                        {formatPrice(item.totalPrice)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Step 3: Reason */}
              <View style={{ gap: 7 }}>
                <Text style={styles.stepLabel}>3. SELECT QUALITY REASON</Text>
                <View style={styles.reasonGrid}>
                  {REASONS.map((r) => {
                    const active = selectedReason === r.id;
                    return (
                      <TouchableOpacity
                        key={r.id}
                        onPress={() => setSelectedReason(r.id)}
                        style={[styles.reasonPill, active && styles.reasonPillActive]}
                      >
                        <Text
                          style={[styles.reasonText, active && styles.reasonTextActive]}
                        >
                          {r.title}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Step 4: Notes */}
              <View style={{ gap: 7 }}>
                <Text style={styles.stepLabel}>4. DESCRIPTION &amp; NOTES</Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Explain what was wrong with the item (at least 10 characters)..."
                  placeholderTextColor={COLORS.slate[400]}
                  multiline
                  numberOfLines={3}
                  style={styles.notesInput}
                />
              </View>

              {/* Step 5: Photo Evidence */}
              <View style={{ gap: 7 }}>
                <Text style={styles.stepLabel}>5. PHOTO EVIDENCE (OPTIONAL)</Text>
                {photoUri ? (
                  <View style={styles.previewWrap}>
                    <Image source={{ uri: photoUri }} style={styles.previewImg} />
                    <TouchableOpacity
                      onPress={() => {
                        setPhotoUri(null);
                        setPhotoDataUrl(null);
                      }}
                      style={styles.removePhotoBtn}
                    >
                      <X size={14} color={COLORS.white} />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.photoBtnsRow}>
                    <TouchableOpacity
                      onPress={() => pickImage(true)}
                      style={styles.photoPickerBtn}
                    >
                      <Camera size={18} color={COLORS.fresh[600]} />
                      <Text style={styles.photoPickerText}>Take Photo</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => pickImage(false)}
                      style={styles.photoPickerBtn}
                    >
                      <ImageIcon size={18} color={COLORS.fresh[600]} />
                      <Text style={styles.photoPickerText}>Choose Gallery</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Submit CTA */}
              <TouchableOpacity
                onPress={handleSubmit}
                disabled={submitting || refundTotal === 0}
                style={[
                  styles.submitBtn,
                  (submitting || refundTotal === 0) && { opacity: 0.5 },
                ]}
              >
                {submitting ? (
                  <ActivityIndicator color={COLORS.white} size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>
                    Submit Guarantee Claim ({formatPrice(refundTotal)})
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* How Refunds Work */}
        <View style={styles.card}>
          <View style={styles.policyHeader}>
            <View style={styles.sparkIcon}>
              <Sparkles size={17} color={COLORS.fresh[700]} />
            </View>
            <Text style={styles.cardTitle}>How Refunds Work</Text>
          </View>
          <View style={styles.policyRow}>
            <CheckCircle2 size={15} color={COLORS.fresh[600]} />
            <Text style={styles.policyText}>
              <Text style={styles.policyBold}>Fast Review:</Text> Claims submitted within 24 hours
              of delivery are reviewed without return shipping.
            </Text>
          </View>
          <View style={styles.policyRow}>
            <CheckCircle2 size={15} color={COLORS.fresh[600]} />
            <Text style={styles.policyText}>
              <Text style={styles.policyBold}>No Food Waste:</Text> You never have to mail back
              spoiled or damaged produce.
            </Text>
          </View>
        </View>

        {/* Refund Claims History */}
        <View style={styles.card}>
          <Text style={styles.stepLabel}>YOUR REFUND CLAIMS ({claims.length})</Text>
          {claims.length === 0 ? (
            <Text style={styles.mutedText}>No refund claims submitted yet.</Text>
          ) : (
            <View style={{ gap: 10 }}>
              {claims.map((c) => {
                const isApproved = c.status === "refunded" || c.status === "approved";
                const isRejected = c.status === "rejected";
                return (
                  <View key={c.id} style={styles.claimRow}>
                    <View style={styles.claimTop}>
                      <Text style={styles.claimNum}>#{c.claim_number}</Text>
                      <Text style={styles.claimAmt}>{formatPrice(Number(c.amount))}</Text>
                    </View>
                    <Text style={styles.claimSub}>
                      {c.stores?.name || "Store"} • Order #
                      {c.orders?.order_number || c.order_id?.slice(0, 8)}
                    </Text>
                    <View style={styles.claimBottom}>
                      <Text style={styles.claimDate}>
                        {new Date(c.created_at).toLocaleDateString()}
                      </Text>
                      <View
                        style={[
                          styles.claimBadge,
                          isApproved
                            ? { backgroundColor: COLORS.emerald[100] }
                            : isRejected
                            ? { backgroundColor: COLORS.rose[100] }
                            : { backgroundColor: COLORS.amber[100] },
                        ]}
                      >
                        <Text
                          style={[
                            styles.claimBadgeText,
                            isApproved
                              ? { color: COLORS.emerald[800] }
                              : isRejected
                              ? { color: COLORS.rose[800] }
                              : { color: COLORS.amber[800] },
                          ]}
                        >
                          {String(c.status).replace("_", " ")}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  topHeader: {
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
    paddingBottom: 40,
  },
  heroCard: {
    borderRadius: RADII.xxl,
    padding: 20,
    gap: 8,
    ...SHADOWS.dark,
  },
  heroPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  heroPillText: {
    fontFamily: FONTS.extrabold,
    fontSize: 9.5,
    color: COLORS.emerald[300],
    letterSpacing: 0.6,
  },
  heroTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 22,
    color: COLORS.white,
  },
  heroDesc: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.slate[300],
    lineHeight: 18,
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
  cardTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.slate[900],
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.rose[50],
    borderWidth: 1,
    borderColor: COLORS.rose[200],
    borderRadius: RADII.md,
    padding: 11,
  },
  errorText: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.rose[800],
  },
  centerBox: {
    paddingVertical: 20,
    alignItems: "center",
    gap: 8,
  },
  mutedText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.slate[500],
    textAlign: "center",
  },
  successBox: {
    backgroundColor: COLORS.fresh[50],
    borderWidth: 1,
    borderColor: COLORS.fresh[200],
    borderRadius: RADII.lg,
    padding: 20,
    alignItems: "center",
    gap: 10,
  },
  successTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.slate[900],
    textAlign: "center",
  },
  successSub: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.slate[600],
    textAlign: "center",
    lineHeight: 18,
  },
  anotherBtn: {
    backgroundColor: COLORS.fresh[600],
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: RADII.md,
    marginTop: 4,
  },
  anotherBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.white,
  },
  stepLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 10.5,
    color: COLORS.slate[600],
    letterSpacing: 0.7,
  },
  orderChip: {
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    backgroundColor: COLORS.slate[50],
    borderRadius: RADII.md,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  orderChipActive: {
    backgroundColor: COLORS.fresh[600],
    borderColor: COLORS.fresh[600],
  },
  orderChipNum: {
    fontFamily: FONTS.extrabold,
    fontSize: 12.5,
    color: COLORS.slate[900],
  },
  orderChipMeta: {
    fontFamily: FONTS.medium,
    fontSize: 10.5,
    color: COLORS.slate[500],
    marginTop: 2,
  },
  itemCheckRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    borderRadius: RADII.md,
    padding: 12,
  },
  itemCheckRowActive: {
    borderColor: COLORS.fresh[600],
    backgroundColor: COLORS.fresh[50],
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: COLORS.slate[300],
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxActive: {
    backgroundColor: COLORS.fresh[600],
    borderColor: COLORS.fresh[600],
  },
  itemName: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.slate[900],
  },
  itemSub: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.slate[500],
  },
  itemRefundAmt: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.slate[600],
  },
  reasonGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  reasonPill: {
    width: "48%",
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    borderRadius: RADII.md,
    paddingHorizontal: 11,
    paddingVertical: 11,
  },
  reasonPillActive: {
    borderColor: COLORS.fresh[600],
    backgroundColor: COLORS.fresh[50],
  },
  reasonText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.slate[600],
  },
  reasonTextActive: {
    color: COLORS.fresh[800],
  },
  notesInput: {
    backgroundColor: COLORS.slate[50],
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    borderRadius: RADII.md,
    padding: 12,
    minHeight: 82,
    textAlignVertical: "top",
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.slate[900],
  },
  photoBtnsRow: {
    flexDirection: "row",
    gap: 10,
  },
  photoPickerBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: COLORS.slate[300],
    backgroundColor: COLORS.slate[50],
    borderRadius: RADII.lg,
    paddingVertical: 16,
  },
  photoPickerText: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.slate[800],
  },
  previewWrap: {
    position: "relative",
    alignSelf: "flex-start",
  },
  previewImg: {
    width: 120,
    height: 120,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
  },
  removePhotoBtn: {
    position: "absolute",
    top: -6,
    right: -6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.slate[900],
    alignItems: "center",
    justifyContent: "center",
  },
  submitBtn: {
    height: 52,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.fresh[600],
    alignItems: "center",
    justifyContent: "center",
    ...SHADOWS.fresh,
  },
  submitBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.white,
  },
  policyHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  sparkIcon: {
    width: 34,
    height: 34,
    borderRadius: RADII.md,
    backgroundColor: COLORS.fresh[100],
    alignItems: "center",
    justifyContent: "center",
  },
  policyRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  policyText: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.slate[600],
    lineHeight: 17,
  },
  policyBold: {
    fontFamily: FONTS.bold,
    color: COLORS.slate[900],
  },
  claimRow: {
    backgroundColor: COLORS.slate[50],
    borderWidth: 1,
    borderColor: COLORS.slate[100],
    borderRadius: RADII.md,
    padding: 12,
    gap: 4,
  },
  claimTop: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  claimNum: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.slate[900],
  },
  claimAmt: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.emerald[700],
  },
  claimSub: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.slate[500],
  },
  claimBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  claimDate: {
    fontFamily: FONTS.regular,
    fontSize: 10.5,
    color: COLORS.slate[400],
  },
  claimBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.full,
  },
  claimBadgeText: {
    fontFamily: FONTS.extrabold,
    fontSize: 9.5,
    textTransform: "uppercase",
  },
});
