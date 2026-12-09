import React, { useCallback, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Linking,
  Alert,
  Modal,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import {
  Store,
  MapPin,
  Navigation,
  Phone,
  PackageCheck,
  Truck,
  CheckCircle2,
  Plus,
  Thermometer,
  Radio,
  Bike,
  ChevronRight,
  X,
  CheckSquare,
  Square,
  ShoppingBag,
} from "lucide-react-native";
import { COLORS, FONTS, RADII, SHADOWS, formatMoney } from "../theme/theme";
import { useRiderAuthStore } from "../store/riderAuthStore";
import {
  acceptPickupJob,
  advanceDeliveryStage,
  fetchRiderDashboard,
  setRiderOnlineStatus,
  toggleChecklistItem,
} from "../lib/riderApi";
import type { AvailablePickup, RiderDelivery } from "../types";

const STATUS_STYLE: Record<string, { label: string; bg: string; fg: string }> = {
  assigned: { label: "Pickup Ready", bg: COLORS.amberLight, fg: COLORS.amberDark },
  picked_up: { label: "Picked Up", bg: COLORS.blueLight, fg: COLORS.blue },
  in_transit: { label: "In Transit", bg: COLORS.primaryLight, fg: COLORS.forest },
  delivered: { label: "Delivered", bg: COLORS.surfaceAlt, fg: COLORS.textSecondary },
};

export function DashboardScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const rider = useRiderAuthStore((s) => s.rider);
  const setProfile = useRiderAuthStore((s) => s.setProfile);
  const setActiveDeliveries = useRiderAuthStore((s) => s.setActiveDeliveries);

  const [assigned, setAssigned] = useState<RiderDelivery[]>([]);
  const [available, setAvailable] = useState<AvailablePickup[]>([]);
  const [completed, setCompleted] = useState<RiderDelivery[]>([]);
  const [selectedDeliveryId, setSelectedDeliveryId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [togglingDuty, setTogglingDuty] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);

  const loadDashboard = useCallback(
    async (silent = false) => {
      if (!rider?.id) {
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      setLoadError(null);
      try {
        const res = await fetchRiderDashboard(rider.id);
        if (res.success) {
          hasLoadedRef.current = true;
          const nextAssigned = res.assigned || [];
          setAssigned(nextAssigned);
          setActiveDeliveries(nextAssigned);
          setAvailable(res.available || []);
          setCompleted(res.completed || []);
          if (res.profile) {
            setProfile(res.profile);
          }
        } else {
          setLoadError(res.error || "Could not load jobs.");
        }
      } catch (err: any) {
        setLoadError(err?.message || "Could not load jobs.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [rider?.id, setProfile, setActiveDeliveries]
  );

  useFocusEffect(
    useCallback(() => {
      loadDashboard(hasLoadedRef.current);
    }, [loadDashboard])
  );

  const handleToggleOnline = async () => {
    if (!rider?.id || togglingDuty) return;
    const nextOnline = !rider.isOnline;
    setTogglingDuty(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setProfile({ isOnline: nextOnline });
    const res = await setRiderOnlineStatus(rider.id, nextOnline);
    if (!res.success) {
      setProfile({ isOnline: !nextOnline });
      Alert.alert("Could not update duty status", res.error || "Please try again.");
    }
    setTogglingDuty(false);
  };

  const handleAdvance = async (
    delivery: RiderDelivery,
    nextStatus: "picked_up" | "in_transit" | "delivered"
  ) => {
    if (!rider?.id || busyId) return;
    setBusyId(delivery.id);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const res = await advanceDeliveryStage(rider.id, delivery.id, nextStatus);
    if (res.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await loadDashboard(true);
    } else {
      Alert.alert("Update Failed", res.error || "Could not update delivery stage.");
    }
    setBusyId(null);
  };

  const handleAccept = async (pickup: AvailablePickup) => {
    if (!rider?.id || busyId) return;
    setBusyId(pickup.vendorOrderId);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const res = await acceptPickupJob(rider.id, pickup.vendorOrderId);
    if (res.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await loadDashboard(true);
    } else {
      Alert.alert("Could Not Accept", res.error || "Order may have been claimed already.");
    }
    setBusyId(null);
  };

  const handleCall = (phone: string) => {
    const clean = phone.replace(/[^\d+]/g, "");
    if (clean) Linking.openURL(`tel:${clean}`).catch(() => {});
  };

  const handleToggleItem = async (deliveryId: string, itemId: string) => {
    if (!rider?.id) return;
    Haptics.selectionAsync().catch(() => {});
    setAssigned((prev) =>
      prev.map((d) =>
        d.id !== deliveryId
          ? d
          : {
              ...d,
              items: d.items.map((it) =>
                it.id === itemId ? { ...it, checked: !it.checked } : it
              ),
            }
      )
    );
    await toggleChecklistItem(rider.id, deliveryId, itemId);
  };

  const selectedDelivery = assigned.find((d) => d.id === selectedDeliveryId) || null;

  const isOnline = Boolean(rider?.isOnline);
  const firstName = rider?.fullName?.split(" ")[0] || "Rider";
  const activeBatchTotal = assigned.reduce((sum, d) => sum + d.courierFee + d.tipAmount, 0);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {/* Sticky Simple Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.riderMeta}>
          <Text style={styles.greeting}>Hi, {firstName}</Text>
          <View style={styles.vehicleRow}>
            <Bike size={13} color={COLORS.primary} />
            <Text style={styles.vehicleText}>{rider?.vehicle || "Eco E-Bike"}</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={handleToggleOnline}
          disabled={togglingDuty}
          activeOpacity={0.85}
          style={[styles.dutyPill, isOnline ? styles.dutyOnline : styles.dutyOffline]}
        >
          <View style={[styles.dutyDot, { backgroundColor: isOnline ? COLORS.white : COLORS.textMuted }]} />
          <Text style={[styles.dutyText, { color: isOnline ? COLORS.white : COLORS.textSecondary }]}>
            {isOnline ? "ONLINE" : "OFFLINE"}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadDashboard(true);
            }}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* Shift Overview Strip */}
        <View style={styles.summaryRow}>
          <View style={[styles.summaryCard, styles.summaryPrimary]}>
            <Text style={styles.summaryLabelLight}>Active Batch</Text>
            <Text style={styles.summaryValueLight}>{formatMoney(activeBatchTotal)}</Text>
            <Text style={styles.summarySubLight}>
              {assigned.length} active {assigned.length === 1 ? "job" : "jobs"}
            </Text>
          </View>

          <View style={[styles.summaryCard, styles.summaryLight, SHADOWS.card]}>
            <Text style={styles.summaryLabel}>Nearby Pool</Text>
            <Text style={styles.summaryValue}>{available.length}</Text>
            <Text style={styles.summarySub}>
              {available.length === 1 ? "pickup ready" : "pickups ready"}
            </Text>
          </View>
        </View>

        {loadError && (
          <TouchableOpacity
            onPress={() => loadDashboard(false)}
            activeOpacity={0.85}
            style={[styles.offlineBanner, { backgroundColor: COLORS.dangerLight }]}
          >
            <Radio size={16} color={COLORS.danger} />
            <Text style={[styles.offlineBannerText, { color: COLORS.danger }]}>
              {loadError} (Tap to retry)
            </Text>
          </TouchableOpacity>
        )}

        {!isOnline && (
          <View style={styles.offlineBanner}>
            <Radio size={16} color={COLORS.amberDark} />
            <Text style={styles.offlineBannerText}>
              You are offline. Tap ONLINE above to receive new dispatch alerts.
            </Text>
          </View>
        )}

        {loading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator color={COLORS.primary} />
            <Text style={styles.loadingText}>Syncing live dispatch...</Text>
          </View>
        ) : (
          <>
            {/* Active Deliveries */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Active Deliveries</Text>
              <Text style={styles.sectionCount}>{assigned.length}</Text>
            </View>

            {assigned.length === 0 ? (
              <View style={[styles.emptyCard, SHADOWS.card]}>
                <PackageCheck size={28} color={COLORS.textMuted} />
                <Text style={styles.emptyTitle}>No active jobs right now</Text>
                <Text style={styles.emptySub}>
                  Tap &ldquo;Accept Job&rdquo; on any nearby pickup below to start delivering.
                </Text>
              </View>
            ) : (
              assigned.map((del) => {
                const st = STATUS_STYLE[del.status] || STATUS_STYLE.assigned;
                const isBusy = busyId === del.id;
                const totalPay = del.courierFee + del.tipAmount;

                return (
                  <View key={del.id} style={[styles.jobCard, SHADOWS.card]}>
                    {/* Tappable Order Summary & Stops — Opens Full Order Details Modal */}
                    <TouchableOpacity
                      activeOpacity={0.82}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setSelectedDeliveryId(del.id);
                      }}
                      style={{ gap: 12 }}
                    >
                      {/* Top Row */}
                      <View style={styles.jobHeader}>
                        <View>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                            <Text style={styles.orderNum}>#{del.orderNumber}</Text>
                            <View style={styles.itemsCountPill}>
                              <ShoppingBag size={10} color={COLORS.forest} />
                              <Text style={styles.itemsCountText}>
                                {del.items.length} {del.items.length === 1 ? "item" : "items"}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.windowText}>
                            {del.deliveryWindow || "30-Min Express"}
                          </Text>
                        </View>
                        <View style={styles.pillRow}>
                          <View style={[styles.statusPill, { backgroundColor: st.bg }]}>
                            <Text style={[styles.statusPillText, { color: st.fg }]}>{st.label}</Text>
                          </View>
                          <View style={styles.tempPill}>
                            <Thermometer size={11} color={COLORS.blue} />
                            <Text style={styles.tempPillText}>{del.bagTempCelsius.toFixed(1)}°C</Text>
                          </View>
                        </View>
                      </View>

                      {/* Route Stops */}
                      <View style={styles.stopsBox}>
                        <View style={styles.stopRow}>
                          <View style={[styles.stopIcon, { backgroundColor: COLORS.amberLight }]}>
                            <Store size={14} color={COLORS.amberDark} />
                          </View>
                          <View style={styles.stopTextWrap}>
                            <Text style={styles.stopLabel}>PICKUP</Text>
                            <Text style={styles.stopMain} numberOfLines={1}>
                              {del.storeName}
                            </Text>
                            <Text style={styles.stopSub} numberOfLines={1}>
                              {del.pickupAddress}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.stopDivider} />

                        <View style={styles.stopRow}>
                          <View style={[styles.stopIcon, { backgroundColor: COLORS.primaryLight }]}>
                            <MapPin size={14} color={COLORS.primary} />
                          </View>
                          <View style={styles.stopTextWrap}>
                            <Text style={styles.stopLabel}>DROPOFF</Text>
                            <Text style={styles.stopMain} numberOfLines={1}>
                              {del.customerName}
                            </Text>
                            <Text style={styles.stopSub} numberOfLines={2}>
                              {del.dropoffAddress}
                            </Text>
                            {del.deliveryInstructions ? (
                              <Text style={styles.noteText} numberOfLines={2}>
                                Note: {del.deliveryInstructions}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                      </View>

                      <View style={styles.detailsHintRow}>
                        <Text style={styles.detailsHintText}>
                          Tap to view full order items &amp; pickup details
                        </Text>
                        <ChevronRight size={14} color={COLORS.primary} />
                      </View>
                    </TouchableOpacity>

                    {/* Payout + Quick Actions */}
                    <View style={styles.payoutRow}>
                      <View>
                        <Text style={styles.payoutLabel}>Trip Earnings</Text>
                        <Text style={styles.payoutAmount}>
                          {formatMoney(totalPay)}{" "}
                          <Text style={styles.tipInline}>
                            (incl. {formatMoney(del.tipAmount)} tip)
                          </Text>
                        </Text>
                      </View>
                      <View style={styles.iconActions}>
                        <TouchableOpacity
                          onPress={() => navigation.navigate("Route", { deliveryId: del.id })}
                          style={styles.iconBtnDark}
                        >
                          <Navigation size={15} color={COLORS.amber} />
                          <Text style={styles.iconBtnDarkText}>Route</Text>
                        </TouchableOpacity>
                        {del.customerPhone ? (
                          <TouchableOpacity
                            onPress={() => handleCall(del.customerPhone)}
                            style={styles.iconBtnLight}
                          >
                            <Phone size={15} color={COLORS.text} />
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>

                    {/* Primary 1-Tap Stage Button */}
                    {del.status === "assigned" && (
                      <TouchableOpacity
                        onPress={() => handleAdvance(del, "picked_up")}
                        disabled={isBusy}
                        activeOpacity={0.85}
                        style={[styles.primaryAction, { backgroundColor: COLORS.amber }]}
                      >
                        {isBusy ? (
                          <ActivityIndicator color={COLORS.text} />
                        ) : (
                          <>
                            <PackageCheck size={18} color={COLORS.text} />
                            <Text style={[styles.primaryActionText, { color: COLORS.text }]}>
                              Mark Picked Up
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                    )}

                    {del.status === "picked_up" && (
                      <TouchableOpacity
                        onPress={() => handleAdvance(del, "in_transit")}
                        disabled={isBusy}
                        activeOpacity={0.85}
                        style={[styles.primaryAction, { backgroundColor: COLORS.blue }]}
                      >
                        {isBusy ? (
                          <ActivityIndicator color={COLORS.white} />
                        ) : (
                          <>
                            <Truck size={18} color={COLORS.white} />
                            <Text style={styles.primaryActionText}>Start Delivery</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    )}

                    {del.status === "in_transit" && (
                      <TouchableOpacity
                        onPress={() => handleAdvance(del, "delivered")}
                        disabled={isBusy}
                        activeOpacity={0.85}
                        style={[styles.primaryAction, { backgroundColor: COLORS.primary }]}
                      >
                        {isBusy ? (
                          <ActivityIndicator color={COLORS.white} />
                        ) : (
                          <>
                            <CheckCircle2 size={18} color={COLORS.white} />
                            <Text style={styles.primaryActionText}>Confirm Delivered</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })
            )}

            {/* Available Pickups Pool */}
            <View style={[styles.sectionHeader, { marginTop: 8 }]}>
              <Text style={styles.sectionTitle}>Available Pickups</Text>
              <Text style={styles.sectionCount}>{available.length}</Text>
            </View>

            {available.length === 0 ? (
              <View style={[styles.emptyCard, SHADOWS.card]}>
                <Text style={styles.emptySub}>
                  All nearby orders are currently assigned. Pull down to refresh.
                </Text>
              </View>
            ) : (
              available.map((av) => {
                const isBusy = busyId === av.vendorOrderId;
                return (
                  <View key={av.vendorOrderId} style={[styles.availCard, SHADOWS.card]}>
                    <View style={styles.availTop}>
                      <Text style={styles.orderNum}>#{av.orderNumber}</Text>
                      <View style={styles.availBadge}>
                        <Text style={styles.availBadgeText}>
                          {av.itemCount} {av.itemCount === 1 ? "item" : "items"} • {av.vendorOrderStatus}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.availLine} numberOfLines={1}>
                      From: <Text style={styles.bold}>{av.storeName}</Text>
                    </Text>
                    <Text style={styles.availSub} numberOfLines={1}>
                      To: {av.customerName} — {av.dropoffAddress}
                    </Text>

                    <View style={styles.availFooter}>
                      <View>
                        <Text style={styles.payoutLabel}>Est. Payout</Text>
                        <Text style={styles.payoutAmount}>
                          {formatMoney(av.estimatedFee + av.estimatedTip)}
                        </Text>
                      </View>

                      <TouchableOpacity
                        onPress={() => handleAccept(av)}
                        disabled={isBusy}
                        activeOpacity={0.85}
                        style={styles.acceptBtn}
                      >
                        {isBusy ? (
                          <ActivityIndicator color={COLORS.white} size="small" />
                        ) : (
                          <>
                            <Plus size={16} color={COLORS.white} />
                            <Text style={styles.acceptBtnText}>Accept Job</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}

            {/* Recent Completed */}
            {completed.length > 0 && (
              <>
                <View style={[styles.sectionHeader, { marginTop: 8 }]}>
                  <Text style={styles.sectionTitle}>Recently Completed</Text>
                  <Text style={styles.sectionCount}>{completed.length}</Text>
                </View>
                <View style={[styles.completedBox, SHADOWS.card]}>
                  {completed.slice(0, 4).map((c, idx) => (
                    <View
                      key={c.id}
                      style={[
                        styles.completedRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: COLORS.borderLight },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.completedTitle} numberOfLines={1}>
                          #{c.orderNumber} • {c.storeName}
                        </Text>
                        <Text style={styles.completedSub} numberOfLines={1}>
                          Delivered to {c.customerName}
                        </Text>
                      </View>
                      <Text style={styles.completedPay}>
                        +{formatMoney(c.courierFee + c.tipAmount)}
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* Order Details Modal Sheet */}
      <Modal
        visible={Boolean(selectedDelivery)}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedDeliveryId(null)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { paddingBottom: Math.max(insets.bottom, 20) },
            ]}
          >
            {selectedDelivery && (
              <>
                <View style={styles.modalHandle} />
                <View style={styles.modalHeader}>
                  <View>
                    <Text style={styles.modalTitle}>Order #{selectedDelivery.orderNumber}</Text>
                    <Text style={styles.modalSub}>
                      {selectedDelivery.deliveryWindow || "30-Min Express"} • Cold Bag{" "}
                      {selectedDelivery.bagTempCelsius.toFixed(1)}°C
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setSelectedDeliveryId(null)}
                    style={styles.modalCloseBtn}
                  >
                    <X size={18} color={COLORS.text} />
                  </TouchableOpacity>
                </View>

                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ gap: 14, paddingBottom: 16 }}
                >
                  {/* Locations */}
                  <View style={styles.stopsBox}>
                    <View style={styles.stopRow}>
                      <View style={[styles.stopIcon, { backgroundColor: COLORS.amberLight }]}>
                        <Store size={14} color={COLORS.amberDark} />
                      </View>
                      <View style={styles.stopTextWrap}>
                        <Text style={styles.stopLabel}>PICKUP LOCATION</Text>
                        <Text style={styles.stopMain}>{selectedDelivery.storeName}</Text>
                        <Text style={styles.stopSub}>{selectedDelivery.pickupAddress}</Text>
                      </View>
                    </View>

                    <View style={styles.stopDivider} />

                    <View style={styles.stopRow}>
                      <View style={[styles.stopIcon, { backgroundColor: COLORS.primaryLight }]}>
                        <MapPin size={14} color={COLORS.primary} />
                      </View>
                      <View style={styles.stopTextWrap}>
                        <Text style={styles.stopLabel}>CUSTOMER DROPOFF</Text>
                        <Text style={styles.stopMain}>{selectedDelivery.customerName}</Text>
                        <Text style={styles.stopSub}>{selectedDelivery.dropoffAddress}</Text>
                        {selectedDelivery.customerPhone ? (
                          <Text style={styles.stopSub}>Phone: {selectedDelivery.customerPhone}</Text>
                        ) : null}
                        {selectedDelivery.deliveryInstructions ? (
                          <Text style={styles.noteText}>
                            Instructions: {selectedDelivery.deliveryInstructions}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  </View>

                  {/* Order Items Manifest */}
                  <View style={styles.modalSection}>
                    <View style={styles.modalSectionHeader}>
                      <Text style={styles.modalSectionTitle}>
                        Order Items ({selectedDelivery.items.length})
                      </Text>
                      <Text style={styles.modalCheckedCount}>
                        {selectedDelivery.items.filter((i) => i.checked).length}/
                        {selectedDelivery.items.length} verified
                      </Text>
                    </View>

                    {selectedDelivery.items.length === 0 ? (
                      <Text style={styles.emptySub}>No item list attached to this order.</Text>
                    ) : (
                      selectedDelivery.items.map((item) => (
                        <TouchableOpacity
                          key={item.id}
                          onPress={() => handleToggleItem(selectedDelivery.id, item.id)}
                          activeOpacity={0.75}
                          style={styles.modalItemRow}
                        >
                          {item.checked ? (
                            <CheckSquare size={20} color={COLORS.primary} />
                          ) : (
                            <Square size={20} color={COLORS.textMuted} />
                          )}
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                styles.modalItemName,
                                item.checked && {
                                  textDecorationLine: "line-through",
                                  color: COLORS.textMuted,
                                },
                              ]}
                            >
                              {item.name}
                            </Text>
                            <Text style={styles.modalItemSub}>
                              Qty {item.quantity} • {item.unit}
                            </Text>
                          </View>
                          <Text style={styles.modalItemPrice}>
                            {formatMoney(item.totalPrice || item.price * item.quantity)}
                          </Text>
                        </TouchableOpacity>
                      ))
                    )}
                  </View>

                  {/* Earnings Breakdown */}
                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionTitle}>Trip Payout Breakdown</Text>
                    <View style={styles.breakdownRow}>
                      <Text style={styles.breakdownLabel}>Base Delivery Fee</Text>
                      <Text style={styles.breakdownVal}>
                        {formatMoney(selectedDelivery.courierFee)}
                      </Text>
                    </View>
                    <View style={styles.breakdownRow}>
                      <Text style={styles.breakdownLabel}>Customer Tip</Text>
                      <Text style={[styles.breakdownVal, { color: COLORS.primary }]}>
                        +{formatMoney(selectedDelivery.tipAmount)}
                      </Text>
                    </View>
                    <View style={[styles.breakdownRow, styles.breakdownTotalRow]}>
                      <Text style={styles.breakdownTotalLabel}>Total Earnings</Text>
                      <Text style={styles.breakdownTotalVal}>
                        {formatMoney(selectedDelivery.courierFee + selectedDelivery.tipAmount)}
                      </Text>
                    </View>
                  </View>
                </ScrollView>

                {/* Modal Footer Actions */}
                <View style={styles.modalFooter}>
                  <TouchableOpacity
                    onPress={() => {
                      const id = selectedDelivery.id;
                      setSelectedDeliveryId(null);
                      navigation.navigate("Route", { deliveryId: id });
                    }}
                    style={styles.modalMapBtn}
                  >
                    <Navigation size={16} color={COLORS.amber} />
                    <Text style={styles.modalMapBtnText}>Open Live Map</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={async () => {
                      const next =
                        selectedDelivery.status === "assigned"
                          ? "picked_up"
                          : selectedDelivery.status === "picked_up"
                          ? "in_transit"
                          : "delivered";
                      await handleAdvance(selectedDelivery, next);
                      if (next === "delivered") setSelectedDeliveryId(null);
                    }}
                    disabled={busyId === selectedDelivery.id}
                    style={[
                      styles.modalPrimaryBtn,
                      {
                        backgroundColor:
                          selectedDelivery.status === "assigned"
                            ? COLORS.amber
                            : selectedDelivery.status === "picked_up"
                            ? COLORS.blue
                            : COLORS.primary,
                      },
                    ]}
                  >
                    {busyId === selectedDelivery.id ? (
                      <ActivityIndicator
                        color={selectedDelivery.status === "assigned" ? COLORS.text : COLORS.white}
                      />
                    ) : (
                      <Text
                        style={[
                          styles.modalPrimaryBtnText,
                          selectedDelivery.status === "assigned" && { color: COLORS.text },
                        ]}
                      >
                        {selectedDelivery.status === "assigned"
                          ? "Mark Picked Up"
                          : selectedDelivery.status === "picked_up"
                          ? "Start Delivery"
                          : "Confirm Delivered"}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.canvas,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  riderMeta: {
    gap: 2,
  },
  greeting: {
    fontFamily: FONTS.extrabold,
    fontSize: 20,
    color: COLORS.text,
    letterSpacing: -0.3,
  },
  vehicleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  vehicleText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  dutyPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADII.pill,
  },
  dutyOnline: {
    backgroundColor: COLORS.primary,
  },
  dutyOffline: {
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dutyDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dutyText: {
    fontFamily: FONTS.extrabold,
    fontSize: 12,
    letterSpacing: 0.6,
  },
  scroll: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  summaryRow: {
    flexDirection: "row",
    gap: 12,
  },
  summaryCard: {
    flex: 1,
    borderRadius: RADII.lg,
    padding: 16,
  },
  summaryPrimary: {
    backgroundColor: COLORS.forest,
  },
  summaryLight: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  summaryLabelLight: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: "#BBF7D0",
    textTransform: "uppercase",
  },
  summaryValueLight: {
    fontFamily: FONTS.extrabold,
    fontSize: 24,
    color: COLORS.white,
    marginTop: 4,
  },
  summarySubLight: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: "rgba(255,255,255,0.75)",
    marginTop: 2,
  },
  summaryLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.textMuted,
    textTransform: "uppercase",
  },
  summaryValue: {
    fontFamily: FONTS.extrabold,
    fontSize: 24,
    color: COLORS.text,
    marginTop: 4,
  },
  summarySub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  offlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.amberLight,
    padding: 12,
    borderRadius: RADII.md,
  },
  offlineBannerText: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.amberDark,
  },
  loadingCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 28,
    alignItems: "center",
    gap: 10,
  },
  loadingText: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.text,
  },
  sectionCount: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.primaryDark,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 22,
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyTitle: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text,
  },
  emptySub: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: "center",
    lineHeight: 18,
  },
  jobCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 14,
  },
  jobHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  orderNum: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.text,
  },
  windowText: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  pillRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  statusPillText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  tempPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.blueLight,
  },
  tempPillText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.blue,
  },
  stopsBox: {
    backgroundColor: COLORS.canvas,
    borderRadius: RADII.md,
    padding: 12,
    gap: 10,
  },
  stopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  stopIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  stopTextWrap: {
    flex: 1,
  },
  stopLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.textMuted,
    letterSpacing: 0.6,
  },
  stopMain: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text,
    marginTop: 1,
  },
  stopSub: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  noteText: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.amberDark,
    marginTop: 4,
  },
  stopDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginLeft: 38,
  },
  payoutRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  payoutLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.textMuted,
  },
  payoutAmount: {
    fontFamily: FONTS.extrabold,
    fontSize: 17,
    color: COLORS.text,
  },
  tipInline: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.primary,
  },
  iconActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconBtnDark: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.text,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADII.md,
  },
  iconBtnDarkText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.white,
  },
  iconBtnLight: {
    width: 38,
    height: 38,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryAction: {
    height: 48,
    borderRadius: RADII.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryActionText: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.white,
  },
  availCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  availTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  availBadge: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  availBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.primaryDark,
    textTransform: "capitalize",
  },
  availLine: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text,
  },
  bold: {
    fontFamily: FONTS.bold,
  },
  availSub: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  availFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  acceptBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.md,
  },
  acceptBtnText: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.white,
  },
  completedBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  completedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  completedTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text,
  },
  completedSub: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  completedPay: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.primary,
  },
  itemsCountPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  itemsCountText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.forest,
  },
  detailsHintRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.md,
    backgroundColor: COLORS.primarySoft,
  },
  detailsHintText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.primaryDark,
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
    fontSize: 18,
    color: COLORS.text,
  },
  modalSub: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  modalSection: {
    backgroundColor: COLORS.canvas,
    borderRadius: RADII.lg,
    padding: 14,
    gap: 10,
  },
  modalSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalSectionTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.text,
  },
  modalCheckedCount: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.primaryDark,
  },
  modalItemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
  },
  modalItemName: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text,
  },
  modalItemSub: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  modalItemPrice: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.text,
  },
  breakdownRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  breakdownLabel: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  breakdownVal: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text,
  },
  breakdownTotalRow: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  breakdownTotalLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.text,
  },
  breakdownTotalVal: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.forest,
  },
  modalFooter: {
    flexDirection: "row",
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  modalMapBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.text,
    paddingHorizontal: 14,
    height: 48,
    borderRadius: RADII.md,
  },
  modalMapBtnText: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.white,
  },
  modalPrimaryBtn: {
    flex: 1,
    height: 48,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
  },
  modalPrimaryBtnText: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.white,
  },
});
