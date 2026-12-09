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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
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
} from "lucide-react-native";
import { COLORS, FONTS, RADII, SHADOWS, formatMoney } from "../theme/theme";
import { useRiderAuthStore } from "../store/riderAuthStore";
import {
  fetchRiderEarnings,
  setupRiderStripeConnect,
  triggerRiderCashout,
} from "../lib/riderApi";
import type { EarningsPayload } from "../types";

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
  const rider = useRiderAuthStore((s) => s.rider);
  const [data, setData] = useState<EarningsPayload>(EMPTY_EARNINGS);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cashingOut, setCashingOut] = useState(false);
  const [connectingStripe, setConnectingStripe] = useState(false);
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
            onPress={isStripeConnected ? handleCashout : handleConnectStripe}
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
                  {isStripeConnected ? "Cash Out via Stripe" : "Connect Stripe Payouts"}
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
                <Text style={styles.stripeTitle}>Stripe Payout Gateway</Text>
                <Text style={styles.stripeSub}>
                  {isStripeConnected
                    ? `${data.stripeStatus?.bankName || "Stripe Express"} •••• ${data.stripeStatus?.bankLast4 || "4242"}`
                    : "Connect your bank or debit card via Stripe Express"}
                </Text>
              </View>
            </View>
            {isStripeConnected ? (
              <View style={styles.stripeVerifiedPill}>
                <ShieldCheck size={12} color={COLORS.forest} />
                <Text style={styles.stripeVerifiedText}>Connected</Text>
              </View>
            ) : (
              <TouchableOpacity
                onPress={handleConnectStripe}
                disabled={connectingStripe}
                style={styles.stripeConnectBtn}
              >
                <Text style={styles.stripeConnectText}>Setup</Text>
              </TouchableOpacity>
            )}
          </View>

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
});
