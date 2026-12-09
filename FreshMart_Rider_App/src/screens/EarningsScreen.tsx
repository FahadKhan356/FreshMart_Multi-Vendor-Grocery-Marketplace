import React, { useCallback, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Linking,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import {
  Wallet,
  ArrowUpRight,
  Sparkles,
  CheckCircle2,
  Calendar,
  CreditCard,
  ShieldCheck,
  Zap,
  Building2,
  X,
  Edit3,
} from "lucide-react-native";
import { COLORS, FONTS, RADII, SHADOWS, formatMoney } from "../theme/theme";
import { useRiderAuthStore } from "../store/riderAuthStore";
import {
  fetchRiderEarnings,
  saveRiderBankAccount,
  setupRiderStripeConnect,
  triggerRiderCashout,
} from "../lib/riderApi";
import type { EarningsPayload } from "../types";

const QUICK_BANKS = ["Chase Bank", "Bank of America", "Wells Fargo", "Citibank"];

const EMPTY_EARNINGS: EarningsPayload = {
  todayTotal: 0,
  todayTrips: 0,
  totalTips: 0,
  avgTip: 0,
  lifetimeEarned: 0,
  totalCashedOut: 0,
  availableBalance: 0,
  dailyTotals: [],
  completedDeliveries: [],
  payouts: [],
};

export function EarningsScreen() {
  const insets = useSafeAreaInsets();
  const rider = useRiderAuthStore((s) => s.rider);
  const [data, setData] = useState<EarningsPayload>(EMPTY_EARNINGS);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cashingOut, setCashingOut] = useState(false);
  const [connectingStripe, setConnectingStripe] = useState(false);
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [savingBank, setSavingBank] = useState(false);
  const [accountHolder, setAccountHolder] = useState(rider?.fullName || "");
  const [bankName, setBankName] = useState("");
  const [routingNumber, setRoutingNumber] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [payoutMethod, setPayoutMethod] = useState<"stripe_standard" | "stripe_instant">(
    "stripe_standard"
  );
  const [tab, setTab] = useState<"trips" | "payouts">("trips");
  const hasLoadedRef = useRef(false);

  const loadEarnings = useCallback(
    async (silent = false) => {
      if (!rider?.id) {
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      try {
        const res = await fetchRiderEarnings(rider.id);
        if (res.success) {
          hasLoadedRef.current = true;
          setData({
            todayTotal: res.todayTotal ?? 0,
            todayTrips: res.todayTrips ?? 0,
            totalTips: res.totalTips ?? 0,
            avgTip: res.avgTip ?? 0,
            lifetimeEarned: res.lifetimeEarned ?? 0,
            totalCashedOut: res.totalCashedOut ?? 0,
            availableBalance: res.availableBalance ?? 0,
            dailyTotals: res.dailyTotals || [],
            completedDeliveries: res.completedDeliveries || [],
            payouts: res.payouts || [],
            stripeStatus: res.stripeStatus,
          });
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [rider?.id]
  );

  useFocusEffect(
    useCallback(() => {
      loadEarnings(hasLoadedRef.current);
    }, [loadEarnings])
  );

  const isStripeConnected = Boolean(data.stripeStatus?.connected);

  const openBankModal = () => {
    Haptics.selectionAsync().catch(() => {});
    setAccountHolder(data.stripeStatus?.bankAccountHolder || rider?.fullName || "");
    setBankName(data.stripeStatus?.bankName || "");
    setRoutingNumber("");
    setAccountNumber("");
    setBankModalOpen(true);
  };

  const handleSaveBank = async () => {
    if (!rider?.id || savingBank) return;
    setSavingBank(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const res = await saveRiderBankAccount(rider.id, {
      accountHolder,
      bankName,
      routingNumber,
      accountNumber,
    });
    if (res.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setBankModalOpen(false);
      Alert.alert(
        "Bank Account Saved!",
        `Stripe payouts will now be sent to ${res.bankName} (•••• ${res.bankLast4}).`
      );
      await loadEarnings(true);
    } else {
      Alert.alert("Check Details", res.error || "Could not save bank account.");
    }
    setSavingBank(false);
  };

  const handleConnectStripe = async () => {
    if (!rider?.id || connectingStripe) return;
    setConnectingStripe(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const res = await setupRiderStripeConnect(rider.id);
    if (res.success) {
      if (res.onboardingUrl) {
        Linking.openURL(res.onboardingUrl).catch(() => {});
      } else {
        Alert.alert(
          "Stripe Payouts Connected",
          `Your rider wallet is now linked to ${res.bankName || "Stripe"} (•••• ${res.bankLast4 || "4242"}). You can cash out anytime.`
        );
      }
      await loadEarnings(true);
    } else {
      Alert.alert("Stripe Setup Failed", res.error || "Could not connect Stripe account.");
    }
    setConnectingStripe(false);
  };

  const handleCashout = () => {
    if (!rider?.id || cashingOut || data.availableBalance <= 0) return;
    if (!isStripeConnected) {
      Alert.alert(
        "Connect Stripe First",
        "Link your Stripe payout account once to receive fast bank & debit card payouts.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Connect Stripe", onPress: handleConnectStripe },
        ]
      );
      return;
    }

    const methodText =
      payoutMethod === "stripe_instant"
        ? "Stripe Instant Debit (1.5% max $1.50 fee)"
        : "Stripe Express ACH (Free)";

    Alert.alert(
      "Cash Out via Stripe",
      `Send ${formatMoney(data.availableBalance)} via ${methodText} to ${data.stripeStatus?.bankName || "Stripe"} (•••• ${data.stripeStatus?.bankLast4 || "4242"})?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Send via Stripe",
          onPress: async () => {
            setCashingOut(true);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            const res = await triggerRiderCashout(rider.id, payoutMethod);
            if (res.success) {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              Alert.alert(
                "Stripe Payout Sent!",
                `${formatMoney(res.netAmount ?? res.amount ?? data.availableBalance)} sent via ${res.method || "Stripe"}.\nTransfer ID: ${res.stripeTransferId || res.payoutNumber}`
              );
              await loadEarnings(true);
            } else {
              Alert.alert("Cashout Failed", res.error || "Please try again.");
            }
            setCashingOut(false);
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.topBar}>
        <Text style={styles.headerTitle}>Earnings &amp; Wallet</Text>
        <Text style={styles.headerSub}>100% of customer tips go directly to you</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadEarnings(true);
            }}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* Hero Wallet Balance */}
        <LinearGradient
          colors={[COLORS.forestDeep, COLORS.forest, "#15803D"]}
          style={[styles.heroCard, SHADOWS.floating]}
        >
          <View style={styles.heroTop}>
            <View style={styles.walletPill}>
              <Wallet size={13} color={COLORS.amber} />
              <Text style={styles.walletPillText}>AVAILABLE BALANCE</Text>
            </View>
            <Text style={styles.achLabel}>Powered by Stripe</Text>
          </View>

          <Text style={styles.heroAmount}>{formatMoney(data.availableBalance)}</Text>
          <Text style={styles.heroSub}>
            Lifetime earned: {formatMoney(data.lifetimeEarned)} • Cashed out:{" "}
            {formatMoney(data.totalCashedOut)}
          </Text>

          <TouchableOpacity
            onPress={isStripeConnected ? handleCashout : openBankModal}
            disabled={cashingOut || connectingStripe || (isStripeConnected && data.availableBalance <= 0)}
            activeOpacity={0.85}
            style={[
              styles.cashoutBtn,
              (cashingOut || connectingStripe || (isStripeConnected && data.availableBalance <= 0)) && {
                opacity: 0.55,
              },
            ]}
          >
            {cashingOut || connectingStripe ? (
              <ActivityIndicator color={COLORS.text} />
            ) : (
              <>
                <Text style={styles.cashoutBtnText}>
                  {isStripeConnected ? "Cash Out via Stripe" : "Add Bank & Enable Stripe"}
                </Text>
                <ArrowUpRight size={18} color={COLORS.text} />
              </>
            )}
          </TouchableOpacity>
        </LinearGradient>

        {/* Stripe Payout Gateway Card */}
        <View style={[styles.stripeCard, SHADOWS.card]}>
          <View style={styles.stripeTopRow}>
            <View style={styles.stripeLeft}>
              <View style={styles.stripeIconBox}>
                <CreditCard size={18} color="#635BFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.stripeTitle}>Stripe Bank &amp; Payout Account</Text>
                <Text style={styles.stripeSub}>
                  {isStripeConnected
                    ? `${data.stripeStatus?.bankName || "Stripe Bank"} •••• ${data.stripeStatus?.bankLast4 || "4242"}${data.stripeStatus?.bankAccountHolder ? ` (${data.stripeStatus.bankAccountHolder})` : ""}`
                    : "Add your bank account to receive Stripe payouts"}
                </Text>
              </View>
            </View>
            {isStripeConnected ? (
              <TouchableOpacity onPress={openBankModal} style={styles.editBankBtn}>
                <Edit3 size={12} color={COLORS.forest} />
                <Text style={styles.editBankText}>Change</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={openBankModal}
                style={styles.stripeConnectBtn}
              >
                <Text style={styles.stripeConnectText}>Add Bank</Text>
              </TouchableOpacity>
            )}
          </View>

          {isStripeConnected && (
            <View style={styles.verifiedStrip}>
              <ShieldCheck size={13} color={COLORS.forest} />
              <Text style={styles.verifiedStripText}>
                Stripe Payouts Enabled • Transfers go to •••• {data.stripeStatus?.bankLast4 || "4242"}
              </Text>
            </View>
          )}

          {isStripeConnected && (
            <View style={styles.methodRow}>
              <TouchableOpacity
                onPress={() => setPayoutMethod("stripe_standard")}
                style={[
                  styles.methodChip,
                  payoutMethod === "stripe_standard" && styles.methodChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.methodChipText,
                    payoutMethod === "stripe_standard" && styles.methodChipTextActive,
                  ]}
                >
                  Standard ACH (Free)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setPayoutMethod("stripe_instant")}
                style={[
                  styles.methodChip,
                  payoutMethod === "stripe_instant" && styles.methodChipActive,
                ]}
              >
                <Zap
                  size={12}
                  color={payoutMethod === "stripe_instant" ? COLORS.white : COLORS.amberDark}
                />
                <Text
                  style={[
                    styles.methodChipText,
                    payoutMethod === "stripe_instant" && styles.methodChipTextActive,
                  ]}
                >
                  Instant Debit
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* 3 Clean KPI Tiles */}
        <View style={styles.kpiRow}>
          <View style={[styles.kpiCard, SHADOWS.card]}>
            <Text style={styles.kpiLabel}>Today</Text>
            <Text style={styles.kpiValue}>{formatMoney(data.todayTotal)}</Text>
            <Text style={styles.kpiSub}>
              {data.todayTrips} {data.todayTrips === 1 ? "trip" : "trips"}
            </Text>
          </View>

          <View style={[styles.kpiCard, SHADOWS.card]}>
            <Text style={styles.kpiLabel}>Total Tips</Text>
            <Text style={[styles.kpiValue, { color: COLORS.primary }]}>
              {formatMoney(data.totalTips)}
            </Text>
            <Text style={styles.kpiSub}>Avg {formatMoney(data.avgTip)}</Text>
          </View>

          <View style={[styles.kpiCard, SHADOWS.card]}>
            <Text style={styles.kpiLabel}>Completed</Text>
            <Text style={styles.kpiValue}>{data.completedDeliveries.length}</Text>
            <Text style={styles.kpiSub}>deliveries</Text>
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={COLORS.primary} />
            <Text style={styles.loadingText}>Loading earnings breakdown...</Text>
          </View>
        ) : (
          <>
            {/* Daily Breakdown */}
            {data.dailyTotals.length > 0 && (
              <View style={[styles.card, SHADOWS.card]}>
                <View style={styles.cardHeader}>
                  <Calendar size={15} color={COLORS.primary} />
                  <Text style={styles.cardTitle}>Daily Breakdown</Text>
                </View>

                {data.dailyTotals.slice(0, 7).map((day, idx) => (
                  <View
                    key={day.date}
                    style={[
                      styles.dayRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: COLORS.borderLight },
                    ]}
                  >
                    <View>
                      <Text style={styles.dayDate}>{day.date}</Text>
                      <Text style={styles.dayMeta}>
                        {day.trips} {day.trips === 1 ? "trip" : "trips"} • Tips {formatMoney(day.tips)}
                      </Text>
                    </View>
                    <Text style={styles.dayTotal}>{formatMoney(day.total)}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Simple Segmented Switch */}
            <View style={styles.segmentWrap}>
              <TouchableOpacity
                onPress={() => setTab("trips")}
                style={[styles.segmentBtn, tab === "trips" && styles.segmentBtnActive]}
              >
                <Text style={[styles.segmentText, tab === "trips" && styles.segmentTextActive]}>
                  Completed Trips ({data.completedDeliveries.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setTab("payouts")}
                style={[styles.segmentBtn, tab === "payouts" && styles.segmentBtnActive]}
              >
                <Text style={[styles.segmentText, tab === "payouts" && styles.segmentTextActive]}>
                  Payouts ({data.payouts.length})
                </Text>
              </TouchableOpacity>
            </View>

            {tab === "trips" ? (
              data.completedDeliveries.length === 0 ? (
                <View style={[styles.emptyCard, SHADOWS.card]}>
                  <Sparkles size={22} color={COLORS.textMuted} />
                  <Text style={styles.emptyText}>Complete your first delivery to see trip earnings here.</Text>
                </View>
              ) : (
                <View style={[styles.listCard, SHADOWS.card]}>
                  {data.completedDeliveries.map((d, idx) => (
                    <View
                      key={d.id}
                      style={[
                        styles.listRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: COLORS.borderLight },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle}>#{d.orderNumber} • {d.storeName}</Text>
                        <Text style={styles.rowSub}>
                          Fee {formatMoney(d.courierFee)} + Tip {formatMoney(d.tipAmount)}
                        </Text>
                      </View>
                      <Text style={styles.rowMoney}>
                        +{formatMoney(d.courierFee + d.tipAmount)}
                      </Text>
                    </View>
                  ))}
                </View>
              )
            ) : data.payouts.length === 0 ? (
              <View style={[styles.emptyCard, SHADOWS.card]}>
                <Wallet size={22} color={COLORS.textMuted} />
                <Text style={styles.emptyText}>No cashouts yet. Tap Cash Out Now when you have a balance.</Text>
              </View>
            ) : (
              <View style={[styles.listCard, SHADOWS.card]}>
                {data.payouts.map((p, idx) => (
                  <View
                    key={p.id}
                    style={[
                      styles.listRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: COLORS.borderLight },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <CheckCircle2 size={14} color={COLORS.primary} />
                        <Text style={styles.rowTitle}>{p.payoutNumber}</Text>
                      </View>
                      <Text style={styles.rowSub}>
                        {p.method} • {new Date(p.createdAt).toLocaleDateString()}
                        {p.stripeTransferId ? ` • ${p.stripeTransferId}` : ""}
                      </Text>
                    </View>
                    <Text style={styles.rowMoney}>{formatMoney(p.amount)}</Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Add / Edit Bank Account Modal */}
      <Modal
        visible={bankModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setBankModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View
            style={[
              styles.modalSheet,
              { paddingBottom: Math.max(insets.bottom, 22) },
            ]}
          >
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Building2 size={18} color="#635BFF" />
                <Text style={styles.modalTitle}>Payout Bank Account</Text>
              </View>
              <TouchableOpacity
                onPress={() => setBankModalOpen(false)}
                style={styles.modalCloseBtn}
              >
                <X size={18} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 12, paddingBottom: 12 }}
            >
              <TouchableOpacity
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setAccountHolder(rider?.fullName || "Marcus Vance");
                  setBankName("Chase Bank");
                  setRoutingNumber("110000000");
                  setAccountNumber("000123456789");
                }}
                style={styles.testBankBanner}
              >
                <Sparkles size={14} color="#635BFF" />
                <Text style={styles.testBankText}>
                  Tap to autofill Stripe Test Bank (Routing 110000000)
                </Text>
              </TouchableOpacity>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Account Holder Full Name</Text>
                <TextInput
                  value={accountHolder}
                  onChangeText={setAccountHolder}
                  placeholder="e.g. Marcus Vance"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.fieldInput}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Bank Name</Text>
                <View style={styles.bankChipsRow}>
                  {QUICK_BANKS.map((b) => (
                    <TouchableOpacity
                      key={b}
                      onPress={() => setBankName(b)}
                      style={[
                        styles.bankChip,
                        bankName === b && styles.bankChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.bankChipText,
                          bankName === b && styles.bankChipTextActive,
                        ]}
                      >
                        {b}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  value={bankName}
                  onChangeText={setBankName}
                  placeholder="Or type your bank name..."
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.fieldInput}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Routing Number / Sort Code</Text>
                <TextInput
                  value={routingNumber}
                  onChangeText={setRoutingNumber}
                  placeholder="9-digit routing number (e.g. 110000000)"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="number-pad"
                  maxLength={12}
                  style={styles.fieldInput}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Bank Account Number</Text>
                <TextInput
                  value={accountNumber}
                  onChangeText={setAccountNumber}
                  placeholder="Enter account number"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="number-pad"
                  maxLength={20}
                  style={styles.fieldInput}
                />
              </View>

              <TouchableOpacity
                onPress={handleSaveBank}
                disabled={savingBank}
                activeOpacity={0.85}
                style={styles.saveBankBtn}
              >
                {savingBank ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.saveBankBtnText}>
                    Save Bank &amp; Enable Stripe Payouts
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setBankModalOpen(false);
                  handleConnectStripe();
                }}
                style={styles.expressLinkBtn}
              >
                <Text style={styles.expressLinkText}>
                  Or open Stripe Express Hosted Onboarding →
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  topBar: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  headerTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 20,
    color: COLORS.text,
  },
  headerSub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  scroll: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  heroCard: {
    borderRadius: RADII.xl,
    padding: 20,
    gap: 10,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  walletPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  walletPillText: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: "#BBF7D0",
    letterSpacing: 0.7,
  },
  achLabel: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.amber,
  },
  heroAmount: {
    fontFamily: FONTS.extrabold,
    fontSize: 36,
    color: COLORS.white,
    letterSpacing: -0.8,
  },
  heroSub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: "rgba(255,255,255,0.75)",
  },
  cashoutBtn: {
    marginTop: 6,
    height: 48,
    borderRadius: RADII.md,
    backgroundColor: COLORS.amber,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  cashoutBtnText: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.text,
  },
  kpiRow: {
    flexDirection: "row",
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  kpiLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.textMuted,
  },
  kpiValue: {
    fontFamily: FONTS.extrabold,
    fontSize: 17,
    color: COLORS.text,
    marginTop: 4,
  },
  kpiSub: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  loadingBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 26,
    alignItems: "center",
    gap: 8,
  },
  loadingText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  cardTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.text,
  },
  dayRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
  },
  dayDate: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text,
  },
  dayMeta: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  dayTotal: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.primaryDark,
  },
  segmentWrap: {
    flexDirection: "row",
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: RADII.md,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADII.sm,
    alignItems: "center",
  },
  segmentBtnActive: {
    backgroundColor: COLORS.surface,
  },
  segmentText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  segmentTextActive: {
    color: COLORS.text,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 24,
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: "center",
  },
  listCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 15,
    paddingVertical: 13,
    gap: 10,
  },
  rowTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text,
  },
  rowSub: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  rowMoney: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.primary,
  },
  stripeCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  stripeTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  stripeLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  stripeIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#EEF2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  stripeTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.text,
  },
  stripeSub: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  stripeVerifiedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  stripeVerifiedText: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.forest,
  },
  stripeConnectBtn: {
    backgroundColor: "#635BFF",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.md,
  },
  stripeConnectText: {
    fontFamily: FONTS.extrabold,
    fontSize: 12,
    color: COLORS.white,
  },
  methodRow: {
    flexDirection: "row",
    gap: 8,
  },
  methodChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 9,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surfaceAlt,
  },
  methodChipActive: {
    backgroundColor: COLORS.forest,
  },
  methodChipText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  methodChipTextActive: {
    color: COLORS.white,
  },
  editBankBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  editBankText: {
    fontFamily: FONTS.extrabold,
    fontSize: 11,
    color: COLORS.forest,
  },
  verifiedStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.md,
  },
  verifiedStripText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.forest,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.55)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 10,
    maxHeight: "88%",
  },
  modalHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.border,
    alignSelf: "center",
    marginBottom: 12,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  modalTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 17,
    color: COLORS.text,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  testBankBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#EEF2FF",
    borderWidth: 1,
    borderColor: "#C7D2FE",
    padding: 11,
    borderRadius: RADII.md,
  },
  testBankText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: "#4338CA",
    flex: 1,
  },
  field: {
    gap: 6,
  },
  fieldLabel: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text,
  },
  fieldInput: {
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text,
  },
  bankChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  bankChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceAlt,
  },
  bankChipActive: {
    backgroundColor: "#635BFF",
  },
  bankChipText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  bankChipTextActive: {
    color: COLORS.white,
  },
  saveBankBtn: {
    height: 50,
    borderRadius: RADII.md,
    backgroundColor: "#635BFF",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  saveBankBtnText: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.white,
  },
  expressLinkBtn: {
    alignItems: "center",
    paddingVertical: 8,
  },
  expressLinkText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.primaryDark,
  },
});
