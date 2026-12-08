import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Linking,
  Alert,
  Image,
  Platform,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRoute, useNavigation } from "@react-navigation/native";
import { WebView } from "react-native-webview";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import {
  Navigation,
  Phone,
  Store,
  MapPin,
  Thermometer,
  Minus,
  Plus,
  CheckSquare,
  Square,
  Camera,
  CheckCircle2,
  PackageCheck,
  Truck,
  X,
} from "lucide-react-native";
import { COLORS, FONTS, RADII, SHADOWS, formatMoney } from "../theme/theme";
import { useRiderAuthStore } from "../store/riderAuthStore";
import {
  advanceDeliveryStage,
  fetchRiderRoute,
  recordBagTemperature,
  toggleChecklistItem,
} from "../lib/riderApi";
import type { RiderDelivery } from "../types";

const QUICK_NOTES = ["Handed to customer", "Left at front door", "Left with doorman"];

function buildRouteMapHtml(storeName: string, customerName: string): string {
  const safeStore = storeName.replace(/['"<>&]/g, "");
  const safeCust = customerName.replace(/['"<>&]/g, "");
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; height: 100%; width: 100%; background: #0f172a; }
    .leaflet-control-attribution { display: none; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', { zoomControl: false }).setView([40.6782, -73.9442], 13);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      maxZoom: 19
    }).addTo(map);
    var pickup = [40.6845, -73.9565];
    var dropoff = [40.6718, -73.9362];
    var pMarker = L.circleMarker(pickup, { radius: 8, fillColor: '#F59E0B', color: '#fff', weight: 3, fillOpacity: 1 }).addTo(map).bindPopup('${safeStore}');
    var dMarker = L.circleMarker(dropoff, { radius: 9, fillColor: '#16A34A', color: '#fff', weight: 3, fillOpacity: 1 }).addTo(map).bindPopup('${safeCust}');
    var line = L.polyline([pickup, [40.679, -73.947], dropoff], { color: '#16A34A', weight: 4, dashArray: '8, 8' }).addTo(map);
    map.fitBounds(line.getBounds(), { padding: [36, 36] });
  </script>
</body>
</html>`;
}

export function LiveRouteScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const rider = useRiderAuthStore((s) => s.rider);
  const requestedId: string | undefined = route.params?.deliveryId;

  const [deliveries, setDeliveries] = useState<RiderDelivery[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [tempVal, setTempVal] = useState<number>(3.4);
  const [savingTemp, setSavingTemp] = useState(false);
  const [proofNote, setProofNote] = useState("");
  const [podPhotoUri, setPodPhotoUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadRoute = useCallback(
    async (silent = false) => {
      if (!rider?.id) return;
      if (!silent) setLoading(true);
      try {
        const res = await fetchRiderRoute(rider.id);
        if (res.success && res.activeDeliveries) {
          setDeliveries(res.activeDeliveries);
          if (res.activeDeliveries.length > 0) {
            const match =
              (requestedId && res.activeDeliveries.find((d) => d.id === requestedId)) ||
              res.activeDeliveries.find((d) => d.id === selectedId) ||
              res.activeDeliveries[0];
            setSelectedId(match.id);
            setTempVal(Number(match.bagTempCelsius ?? 3.4));
            setProofNote(match.proofNote || "");
          } else {
            setSelectedId("");
          }
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [rider?.id, requestedId, selectedId]
  );

  useFocusEffect(
    useCallback(() => {
      loadRoute(deliveries.length > 0);
    }, [loadRoute, deliveries.length])
  );

  const active = useMemo(
    () => deliveries.find((d) => d.id === selectedId) || deliveries[0] || null,
    [deliveries, selectedId]
  );

  const mapHtml = useMemo(
    () => (active ? buildRouteMapHtml(active.storeName, active.customerName) : ""),
    [active?.storeName, active?.customerName]
  );

  const handleOpenExternalMaps = () => {
    if (!active) return;
    Haptics.selectionAsync().catch(() => {});
    const origin = encodeURIComponent(active.pickupAddress);
    const dest = encodeURIComponent(active.dropoffAddress);
    const url = Platform.select({
      ios: `http://maps.apple.com/?saddr=${origin}&daddr=${dest}`,
      default: `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}`,
    });
    if (url) Linking.openURL(url).catch(() => {});
  };

  const handleCall = () => {
    if (!active?.customerPhone) return;
    const clean = active.customerPhone.replace(/[^\d+]/g, "");
    if (clean) Linking.openURL(`tel:${clean}`).catch(() => {});
  };

  const handleStepTemp = (delta: number) => {
    Haptics.selectionAsync().catch(() => {});
    setTempVal((prev) => Math.round(Math.max(-10, Math.min(20, prev + delta)) * 10) / 10);
  };

  const handleSaveTemp = async () => {
    if (!rider?.id || !active || savingTemp) return;
    setSavingTemp(true);
    const res = await recordBagTemperature(rider.id, active.id, tempVal, "Rider app check");
    if (res.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await loadRoute(true);
    } else {
      Alert.alert("Temp Log Error", res.error || "Could not record temperature.");
    }
    setSavingTemp(false);
  };

  const handleToggleItem = async (itemId: string) => {
    if (!rider?.id || !active) return;
    Haptics.selectionAsync().catch(() => {});
    // Optimistic update
    setDeliveries((prev) =>
      prev.map((d) =>
        d.id !== active.id
          ? d
          : {
              ...d,
              items: d.items.map((it) =>
                it.id === itemId ? { ...it, checked: !it.checked } : it
              ),
            }
      )
    );
    await toggleChecklistItem(rider.id, active.id, itemId);
  };

  const handleTakePhoto = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        const lib = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          quality: 0.7,
        });
        if (!lib.canceled && lib.assets[0]?.uri) {
          setPodPhotoUri(lib.assets[0].uri);
        }
        return;
      }
      const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
      if (!result.canceled && result.assets[0]?.uri) {
        setPodPhotoUri(result.assets[0].uri);
      }
    } catch {
      // ignore simulator camera cancel
    }
  };

  const handleAdvance = async (nextStatus: "picked_up" | "in_transit" | "delivered") => {
    if (!rider?.id || !active || submitting) return;
    setSubmitting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    const res = await advanceDeliveryStage(rider.id, active.id, nextStatus, {
      bagTempCelsius: tempVal,
      proofNote: nextStatus === "delivered" ? proofNote || "Delivered to customer" : undefined,
    });

    if (res.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (nextStatus === "delivered") {
        const earned = active.courierFee + active.tipAmount;
        setPodPhotoUri(null);
        Alert.alert(
          "Delivery Complete!",
          `${formatMoney(earned)} has been added to your rider earnings.`
        );
      }
      await loadRoute(true);
    } else {
      Alert.alert("Action Failed", res.error || "Could not update delivery status.");
    }
    setSubmitting(false);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.primary} size="large" />
          <Text style={styles.loadingText}>Loading active route...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!active) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.center}>
          <View style={styles.emptyIcon}>
            <Navigation size={30} color={COLORS.primary} />
          </View>
          <Text style={styles.emptyTitle}>No Active Route</Text>
          <Text style={styles.emptySub}>
            Accept a nearby pickup from the Jobs tab to launch turn-by-turn navigation.
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate("Jobs")}
            style={styles.goJobsBtn}
          >
            <Text style={styles.goJobsBtnText}>View Available Jobs</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const isTempSafe = tempVal <= 4.5;
  const checkedCount = active.items.filter((i) => i.checked).length;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.headerTitle}>Live Route</Text>
          <Text style={styles.headerSub}>
            #{active.orderNumber} • Payout {formatMoney(active.courierFee + active.tipAmount)}
          </Text>
        </View>
        <TouchableOpacity onPress={handleOpenExternalMaps} style={styles.navBtn}>
          <Navigation size={15} color={COLORS.white} />
          <Text style={styles.navBtnText}>Open Maps</Text>
        </TouchableOpacity>
      </View>

      {/* Multi-order switcher */}
      {deliveries.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.switcherRow}
        >
          {deliveries.map((d) => {
            const isSel = d.id === active.id;
            return (
              <TouchableOpacity
                key={d.id}
                onPress={() => {
                  setSelectedId(d.id);
                  setTempVal(Number(d.bagTempCelsius ?? 3.4));
                  setProofNote(d.proofNote || "");
                }}
                style={[styles.switchPill, isSel && styles.switchPillActive]}
              >
                <Text style={[styles.switchPillText, isSel && styles.switchPillTextActive]}>
                  #{d.orderNumber} • {d.customerName.split(" ")[0]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadRoute(true);
            }}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* Interactive OpenStreetMap Route Preview */}
        <View style={[styles.mapCard, SHADOWS.card]}>
          <WebView
            originWhitelist={["*"]}
            source={{ html: mapHtml }}
            style={styles.mapView}
            scrollEnabled={false}
          />
          <View style={styles.mapOverlay}>
            <View style={styles.stageBadge}>
              <Text style={styles.stageBadgeText}>
                {active.status.replace(/_/g, " ").toUpperCase()}
              </Text>
            </View>
            {active.customerPhone ? (
              <TouchableOpacity onPress={handleCall} style={styles.callChip}>
                <Phone size={13} color={COLORS.white} />
                <Text style={styles.callChipText}>Call {active.customerName.split(" ")[0]}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {/* Stops Card */}
        <View style={[styles.card, SHADOWS.card]}>
          <View style={styles.stopRow}>
            <View style={[styles.stopIcon, { backgroundColor: COLORS.amberLight }]}>
              <Store size={15} color={COLORS.amberDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.stopTag}>PICKUP STORE</Text>
              <Text style={styles.stopTitle}>{active.storeName}</Text>
              <Text style={styles.stopAddr}>{active.pickupAddress}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.stopRow}>
            <View style={[styles.stopIcon, { backgroundColor: COLORS.primaryLight }]}>
              <MapPin size={15} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.stopTag}>CUSTOMER DROPOFF</Text>
              <Text style={styles.stopTitle}>{active.customerName}</Text>
              <Text style={styles.stopAddr}>{active.dropoffAddress}</Text>
              {active.deliveryInstructions ? (
                <Text style={styles.noteLine}>Note: {active.deliveryInstructions}</Text>
              ) : null}
            </View>
          </View>
        </View>

        {/* Cold-Chain Temp Quick Stepper */}
        <View style={[styles.card, SHADOWS.card]}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardTitleWrap}>
              <Thermometer size={16} color={isTempSafe ? COLORS.blue : COLORS.danger} />
              <Text style={styles.cardTitle}>Cold-Bag Temp</Text>
            </View>
            <View
              style={[
                styles.tempStatusPill,
                { backgroundColor: isTempSafe ? COLORS.primaryLight : COLORS.dangerLight },
              ]}
            >
              <Text
                style={[
                  styles.tempStatusText,
                  { color: isTempSafe ? COLORS.forest : COLORS.danger },
                ]}
              >
                {isTempSafe ? "SAFE < 4.5°C" : "CHECK COOLING"}
              </Text>
            </View>
          </View>

          <View style={styles.tempStepperRow}>
            <TouchableOpacity
              onPress={() => handleStepTemp(-0.2)}
              style={styles.stepperBtn}
            >
              <Minus size={18} color={COLORS.text} />
            </TouchableOpacity>
            <Text style={styles.tempBig}>{tempVal.toFixed(1)}°C</Text>
            <TouchableOpacity
              onPress={() => handleStepTemp(0.2)}
              style={styles.stepperBtn}
            >
              <Plus size={18} color={COLORS.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleSaveTemp}
              disabled={savingTemp}
              style={styles.logTempBtn}
            >
              {savingTemp ? (
                <ActivityIndicator color={COLORS.white} size="small" />
              ) : (
                <Text style={styles.logTempBtnText}>Log</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Pickup Item Checklist */}
        {active.items.length > 0 && (
          <View style={[styles.card, SHADOWS.card]}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Order Items Checklist</Text>
              <Text style={styles.checkCount}>
                {checkedCount}/{active.items.length} checked
              </Text>
            </View>

            {active.items.map((item) => (
              <TouchableOpacity
                key={item.id}
                onPress={() => handleToggleItem(item.id)}
                activeOpacity={0.75}
                style={styles.checkRow}
              >
                {item.checked ? (
                  <CheckSquare size={20} color={COLORS.primary} />
                ) : (
                  <Square size={20} color={COLORS.textMuted} />
                )}
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.checkName,
                      item.checked && { textDecorationLine: "line-through", color: COLORS.textMuted },
                    ]}
                  >
                    {item.name}
                  </Text>
                  <Text style={styles.checkSub}>
                    Qty {item.quantity} • {item.unit}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Proof of Delivery */}
        <View style={[styles.card, SHADOWS.card]}>
          <Text style={styles.cardTitle}>Proof of Delivery</Text>

          <View style={styles.quickNotesRow}>
            {QUICK_NOTES.map((note) => {
              const selected = proofNote === note;
              return (
                <TouchableOpacity
                  key={note}
                  onPress={() => setProofNote(note)}
                  style={[styles.noteChip, selected && styles.noteChipActive]}
                >
                  <Text style={[styles.noteChipText, selected && styles.noteChipTextActive]}>
                    {note}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TextInput
            value={proofNote}
            onChangeText={setProofNote}
            placeholder="Optional dropoff note (e.g. Left at Apt 4B)"
            placeholderTextColor={COLORS.textMuted}
            style={styles.noteInput}
          />

          {podPhotoUri ? (
            <View style={styles.podPreviewWrap}>
              <Image source={{ uri: podPhotoUri }} style={styles.podPreview} />
              <TouchableOpacity
                onPress={() => setPodPhotoUri(null)}
                style={styles.removePhotoBtn}
              >
                <X size={14} color={COLORS.white} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity onPress={handleTakePhoto} style={styles.photoBtn}>
              <Camera size={17} color={COLORS.primaryDark} />
              <Text style={styles.photoBtnText}>Attach Dropoff Photo (Optional)</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Big Primary Stage Action */}
        <View style={styles.ctaGroup}>
          {active.status === "assigned" && (
            <TouchableOpacity
              onPress={() => handleAdvance("picked_up")}
              disabled={submitting}
              activeOpacity={0.85}
              style={[styles.bigBtn, { backgroundColor: COLORS.amber }]}
            >
              {submitting ? (
                <ActivityIndicator color={COLORS.text} />
              ) : (
                <>
                  <PackageCheck size={20} color={COLORS.text} />
                  <Text style={[styles.bigBtnText, { color: COLORS.text }]}>
                    Confirm Store Pickup
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}

          {active.status === "picked_up" && (
            <TouchableOpacity
              onPress={() => handleAdvance("in_transit")}
              disabled={submitting}
              activeOpacity={0.85}
              style={[styles.bigBtn, { backgroundColor: COLORS.blue }]}
            >
              {submitting ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <>
                  <Truck size={20} color={COLORS.white} />
                  <Text style={styles.bigBtnText}>Start Delivery (In Transit)</Text>
                </>
              )}
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={() => handleAdvance("delivered")}
            disabled={submitting}
            activeOpacity={0.85}
            style={[styles.bigBtn, { backgroundColor: COLORS.primary }]}
          >
            {submitting ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <>
                <CheckCircle2 size={20} color={COLORS.white} />
                <Text style={styles.bigBtnText}>Complete Delivery</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    gap: 10,
  },
  loadingText: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.text,
  },
  emptySub: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: "center",
    lineHeight: 19,
  },
  goJobsBtn: {
    marginTop: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: RADII.md,
  },
  goJobsBtnText: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.white,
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
  headerTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 20,
    color: COLORS.text,
  },
  headerSub: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.primaryDark,
    marginTop: 2,
  },
  navBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADII.md,
  },
  navBtnText: {
    fontFamily: FONTS.extrabold,
    fontSize: 12,
    color: COLORS.white,
  },
  switcherRow: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    backgroundColor: COLORS.surface,
  },
  switchPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceAlt,
  },
  switchPillActive: {
    backgroundColor: COLORS.forest,
  },
  switchPillText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  switchPillTextActive: {
    color: COLORS.white,
  },
  scroll: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  mapCard: {
    height: 200,
    borderRadius: RADII.xl,
    overflow: "hidden",
    backgroundColor: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  mapView: {
    flex: 1,
  },
  mapOverlay: {
    position: "absolute",
    top: 12,
    left: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stageBadge: {
    backgroundColor: COLORS.amber,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  stageBadgeText: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.text,
  },
  callChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(15,23,42,0.88)",
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  callChipText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.white,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  stopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  stopIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  stopTag: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.textMuted,
    letterSpacing: 0.6,
  },
  stopTitle: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text,
    marginTop: 1,
  },
  stopAddr: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  noteLine: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.amberDark,
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  cardTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.text,
  },
  tempStatusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  tempStatusText: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
  },
  tempStepperRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  stepperBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  tempBig: {
    fontFamily: FONTS.extrabold,
    fontSize: 22,
    color: COLORS.text,
    minWidth: 74,
    textAlign: "center",
  },
  logTempBtn: {
    backgroundColor: COLORS.blue,
    paddingHorizontal: 18,
    height: 44,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
  },
  logTempBtnText: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.white,
  },
  checkCount: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.primaryDark,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
  },
  checkName: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text,
  },
  checkSub: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.textMuted,
  },
  quickNotesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  noteChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceAlt,
  },
  noteChipActive: {
    backgroundColor: COLORS.primaryLight,
  },
  noteChipText: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  noteChipTextActive: {
    color: COLORS.forest,
  },
  noteInput: {
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text,
  },
  photoBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  photoBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.primaryDark,
  },
  podPreviewWrap: {
    position: "relative",
    alignSelf: "flex-start",
  },
  podPreview: {
    width: 110,
    height: 110,
    borderRadius: RADII.md,
  },
  removePhotoBtn: {
    position: "absolute",
    top: -6,
    right: -6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.text,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaGroup: {
    gap: 10,
    marginTop: 4,
  },
  bigBtn: {
    height: 54,
    borderRadius: RADII.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  bigBtnText: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.white,
  },
});
