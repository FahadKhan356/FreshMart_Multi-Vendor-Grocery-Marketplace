import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  Modal,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useRoute, useNavigation } from "@react-navigation/native";
import * as Location from "expo-location";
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
  Radio,
} from "lucide-react-native";
import { COLORS, FONTS, RADII, SHADOWS, formatMoney } from "../theme/theme";
import { useRiderAuthStore } from "../store/riderAuthStore";
import {
  advanceDeliveryStage,
  fetchRiderRoute,
  pushRiderLocation,
  recordBagTemperature,
  toggleChecklistItem,
} from "../lib/riderApi";
import { RiderLiveMap, type RouteInfo } from "../components/RiderLiveMap";
import type { RiderDelivery } from "../types";

const QUICK_NOTES = ["Handed to customer", "Left at front door", "Left with doorman"];

function computeBearing(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const dLon = toRad(lng2 - lng1);
  const y = Math.sin(dLon) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function LiveRouteScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const rider = useRiderAuthStore((s) => s.rider);
  const cachedDeliveries = useRiderAuthStore((s) => s.activeDeliveries);
  const setActiveDeliveries = useRiderAuthStore((s) => s.setActiveDeliveries);
  const requestedId: string | undefined = route.params?.deliveryId;

  const [deliveries, setDeliveries] = useState<RiderDelivery[]>(cachedDeliveries);
  const [selectedId, setSelectedId] = useState<string>(requestedId || cachedDeliveries[0]?.id || "");
  const [loading, setLoading] = useState(cachedDeliveries.length === 0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const selectedIdRef = useRef<string>(requestedId || cachedDeliveries[0]?.id || "");
  const hasLoadedOnceRef = useRef<boolean>(cachedDeliveries.length > 0);

  // Live GPS + Simulation state
  const [riderCoords, setRiderCoords] = useState<{
    lat: number;
    lng: number;
    heading: number;
    speedKmh: number;
  }>({ lat: 40.6812, lng: -73.951, heading: 0, speedKmh: 0 });
  const [isGpsLive, setIsGpsLive] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [fullscreenMap, setFullscreenMap] = useState(false);

  const routePathRef = useRef<Array<[number, number]>>([]);
  const simIndexRef = useRef<number>(0);
  const lastPushRef = useRef<number>(0);

  // Delivery controls state
  const [tempVal, setTempVal] = useState<number>(3.4);
  const [savingTemp, setSavingTemp] = useState(false);
  const [proofNote, setProofNote] = useState("");
  const [podPhotoUri, setPodPhotoUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadRoute = useCallback(
    async (silent = false) => {
      if (!rider?.id) {
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      setLoadError(null);
      try {
        const res = await fetchRiderRoute(rider.id);
        if (res.success && res.activeDeliveries) {
          hasLoadedOnceRef.current = true;
          setDeliveries(res.activeDeliveries);
          setActiveDeliveries(res.activeDeliveries);
          if (res.activeDeliveries.length > 0) {
            const match =
              (requestedId && res.activeDeliveries.find((d) => d.id === requestedId)) ||
              res.activeDeliveries.find((d) => d.id === selectedIdRef.current) ||
              res.activeDeliveries[0];
            selectedIdRef.current = match.id;
            setSelectedId(match.id);
            setTempVal(Number(match.bagTempCelsius ?? 3.4));
            setProofNote(match.proofNote || "");
            if (match.riderLat && match.riderLng) {
              setRiderCoords((prev) => ({
                lat: match.riderLat || prev.lat,
                lng: match.riderLng || prev.lng,
                heading: match.riderHeading ?? prev.heading,
                speedKmh: match.riderSpeedKmh ?? prev.speedKmh,
              }));
            }
          } else {
            selectedIdRef.current = "";
            setSelectedId("");
          }
        } else if (!res.success) {
          setLoadError(res.error || "Could not load route.");
        }
      } catch (err: any) {
        setLoadError(err?.message || "Could not load route.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [rider?.id, requestedId]
  );

  useEffect(() => {
    if (cachedDeliveries.length > 0 && deliveries.length === 0) {
      setDeliveries(cachedDeliveries);
      hasLoadedOnceRef.current = true;
      setLoading(false);
      setLoadError(null);
      const match =
        (requestedId && cachedDeliveries.find((d) => d.id === requestedId)) || cachedDeliveries[0];
      if (match) {
        selectedIdRef.current = match.id;
        setSelectedId(match.id);
        setTempVal(Number(match.bagTempCelsius ?? 3.4));
        setProofNote(match.proofNote || "");
        if (match.riderLat && match.riderLng) {
          setRiderCoords({
            lat: match.riderLat,
            lng: match.riderLng,
            heading: match.riderHeading ?? 0,
            speedKmh: match.riderSpeedKmh ?? 0,
          });
        }
      }
    }
  }, [cachedDeliveries, deliveries.length, requestedId]);

  useFocusEffect(
    useCallback(() => {
      if (requestedId) {
        selectedIdRef.current = requestedId;
        setSelectedId(requestedId);
      }
      loadRoute(hasLoadedOnceRef.current || cachedDeliveries.length > 0);
    }, [loadRoute, requestedId, cachedDeliveries.length])
  );

  const active = useMemo(
    () => deliveries.find((d) => d.id === selectedId) || deliveries[0] || null,
    [deliveries, selectedId]
  );

  // Broadcast helper (throttled to every 3.5s)
  const syncLocationToBackend = useCallback(
    async (lat: number, lng: number, heading: number, speedKmh: number, force = false) => {
      if (!rider?.id || !active?.id) return;
      const now = Date.now();
      if (!force && now - lastPushRef.current < 3500) return;
      lastPushRef.current = now;

      const res = await pushRiderLocation(rider.id, {
        deliveryId: active.id,
        lat,
        lng,
        heading,
        speedKmh,
      });
      if (res.success) {
        setLastSyncedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
      }
    },
    [rider?.id, active?.id]
  );

  // Real-time expo-location GPS watcher (when not in Demo Sim mode)
  useEffect(() => {
    if (!active?.id || isSimulating) return;
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;

    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted" || cancelled) {
          setIsGpsLive(false);
          return;
        }
        setIsGpsLive(true);
        sub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 4000,
            distanceInterval: 8,
          },
          (loc) => {
            if (cancelled) return;
            const lat = loc.coords.latitude;
            const lng = loc.coords.longitude;
            const heading = loc.coords.heading && loc.coords.heading >= 0 ? loc.coords.heading : 0;
            const speedKmh =
              loc.coords.speed && loc.coords.speed >= 0
                ? Math.round(loc.coords.speed * 3.6 * 10) / 10
                : 0;

            setRiderCoords({ lat, lng, heading, speedKmh });
            syncLocationToBackend(lat, lng, heading, speedKmh);
          }
        );
      } catch {
        setIsGpsLive(false);
      }
    })();

    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, [active?.id, isSimulating, syncLocationToBackend]);

  // Demo Ride Simulation along real OSRM road coordinates (streams live to Supabase!)
  useEffect(() => {
    if (!isSimulating || !active) return;

    const timer = setInterval(() => {
      const pts = routePathRef.current;
      if (pts.length < 2) {
        // Fallback linear interpolation toward target
        const targetLat = active.status === "assigned" ? active.pickupLat ?? 40.6845 : active.dropoffLat ?? 40.6718;
        const targetLng = active.status === "assigned" ? active.pickupLng ?? -73.9565 : active.dropoffLng ?? -73.9362;
        setRiderCoords((prev) => {
          const nextLat = prev.lat + (targetLat - prev.lat) * 0.14;
          const nextLng = prev.lng + (targetLng - prev.lng) * 0.14;
          const heading = computeBearing(prev.lat, prev.lng, nextLat, nextLng);
          syncLocationToBackend(nextLat, nextLng, heading, 24.5, true);
          return { lat: nextLat, lng: nextLng, heading, speedKmh: 24.5 };
        });
        return;
      }

      const stepJump = Math.max(1, Math.floor(pts.length / 22));
      const nextIdx = Math.min(simIndexRef.current + stepJump, pts.length - 1);
      const prevPt = pts[simIndexRef.current] || pts[0];
      const nextPt = pts[nextIdx];
      simIndexRef.current = nextIdx;

      const heading = computeBearing(prevPt[0], prevPt[1], nextPt[0], nextPt[1]);
      const speedKmh = nextIdx >= pts.length - 1 ? 0 : 26.4;
      setRiderCoords({ lat: nextPt[0], lng: nextPt[1], heading, speedKmh });
      syncLocationToBackend(nextPt[0], nextPt[1], heading, speedKmh, true);

      if (nextIdx >= pts.length - 1) {
        setIsSimulating(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    }, 2200);

    return () => clearInterval(timer);
  }, [isSimulating, active, syncLocationToBackend]);

  const handleRouteCalculated = useCallback((info: RouteInfo) => {
    if (info.coordinates && info.coordinates.length > 1) {
      routePathRef.current = info.coordinates;
      simIndexRef.current = 0;
    }
  }, []);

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
        setIsSimulating(false);
        setFullscreenMap(false);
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
          <Text style={styles.loadingText}>Loading live GPS route...</Text>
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
          <Text style={styles.emptyTitle}>
            {loadError ? "Backend Not Connected" : "No Active Route"}
          </Text>
          <Text style={styles.emptySub}>
            {loadError ||
              "Accept a nearby pickup from the Jobs tab to launch real-time open-source GPS navigation."}
          </Text>
          <TouchableOpacity
            onPress={() => (loadError ? loadRoute(false) : navigation.navigate("Jobs"))}
            style={styles.goJobsBtn}
          >
            <Text style={styles.goJobsBtnText}>
              {loadError ? "Retry Connection" : "View Available Jobs"}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const isTempSafe = tempVal <= 4.5;
  const checkedCount = active.items.filter((i) => i.checked).length;
  const pickupLat = active.pickupLat ?? 40.6845;
  const pickupLng = active.pickupLng ?? -73.9565;
  const dropoffLat = active.dropoffLat ?? 40.6718;
  const dropoffLng = active.dropoffLng ?? -73.9362;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.headerTitle}>Live GPS Route</Text>
          <View style={styles.liveSubRow}>
            <Radio size={12} color={isGpsLive || isSimulating ? COLORS.primary : COLORS.textMuted} />
            <Text style={styles.headerSub}>
              #{active.orderNumber}
              {lastSyncedAt ? ` • Synced ${lastSyncedAt}` : ` • ${formatMoney(active.courierFee + active.tipAmount)}`}
            </Text>
          </View>
        </View>

        {active.customerPhone ? (
          <TouchableOpacity onPress={handleCall} style={styles.callTopBtn}>
            <Phone size={15} color={COLORS.white} />
            <Text style={styles.callTopText}>Call</Text>
          </TouchableOpacity>
        ) : null}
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
                  setIsSimulating(false);
                  selectedIdRef.current = d.id;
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
        {/* Full-Featured Open-Source Leaflet + OSRM Map */}
        <RiderLiveMap
          pickupLat={pickupLat}
          pickupLng={pickupLng}
          dropoffLat={dropoffLat}
          dropoffLng={dropoffLng}
          riderLat={riderCoords.lat}
          riderLng={riderCoords.lng}
          riderHeading={riderCoords.heading}
          riderSpeedKmh={riderCoords.speedKmh}
          storeName={active.storeName}
          customerName={active.customerName}
          deliveryStatus={active.status}
          isGpsLive={isGpsLive}
          isSimulating={isSimulating}
          onToggleSimulate={() => {
            Haptics.selectionAsync().catch(() => {});
            setIsSimulating((v) => !v);
          }}
          onOpenExternalMaps={handleOpenExternalMaps}
          onRouteCalculated={handleRouteCalculated}
          onToggleFullscreen={() => setFullscreenMap(true)}
          height={320}
        />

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
            <TouchableOpacity onPress={() => handleStepTemp(-0.2)} style={styles.stepperBtn}>
              <Minus size={18} color={COLORS.text} />
            </TouchableOpacity>
            <Text style={styles.tempBig}>{tempVal.toFixed(1)}°C</Text>
            <TouchableOpacity onPress={() => handleStepTemp(0.2)} style={styles.stepperBtn}>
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
              <TouchableOpacity onPress={() => setPodPhotoUri(null)} style={styles.removePhotoBtn}>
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

      {/* Fullscreen Navigation Map Modal */}
      <Modal
        visible={fullscreenMap}
        animationType="slide"
        onRequestClose={() => setFullscreenMap(false)}
      >
        <View style={[styles.fsContainer, { paddingTop: Math.max(insets.top, 48) }]}>
          <RiderLiveMap
            pickupLat={pickupLat}
            pickupLng={pickupLng}
            dropoffLat={dropoffLat}
            dropoffLng={dropoffLng}
            riderLat={riderCoords.lat}
            riderLng={riderCoords.lng}
            riderHeading={riderCoords.heading}
            riderSpeedKmh={riderCoords.speedKmh}
            storeName={active.storeName}
            customerName={active.customerName}
            deliveryStatus={active.status}
            isGpsLive={isGpsLive}
            isSimulating={isSimulating}
            onToggleSimulate={() => {
              Haptics.selectionAsync().catch(() => {});
              setIsSimulating((v) => !v);
            }}
            onOpenExternalMaps={handleOpenExternalMaps}
            onRouteCalculated={handleRouteCalculated}
            isFullscreen
            onToggleFullscreen={() => setFullscreenMap(false)}
          />

          <View
            style={[
              styles.fsFooter,
              { paddingBottom: Math.max(insets.bottom, 18) },
            ]}
          >
            <View style={styles.fsInfoRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fsStopTitle} numberOfLines={1}>
                  {active.status === "assigned" ? active.storeName : active.customerName}
                </Text>
                <Text style={styles.fsStopAddr} numberOfLines={1}>
                  {active.status === "assigned" ? active.pickupAddress : active.dropoffAddress}
                </Text>
              </View>
              {active.customerPhone ? (
                <TouchableOpacity onPress={handleCall} style={styles.fsCallBtn}>
                  <Phone size={16} color={COLORS.white} />
                </TouchableOpacity>
              ) : null}
            </View>

            <TouchableOpacity
              onPress={() =>
                handleAdvance(
                  active.status === "assigned"
                    ? "picked_up"
                    : active.status === "picked_up"
                    ? "in_transit"
                    : "delivered"
                )
              }
              disabled={submitting}
              style={[
                styles.bigBtn,
                {
                  backgroundColor:
                    active.status === "assigned"
                      ? COLORS.amber
                      : active.status === "picked_up"
                      ? COLORS.blue
                      : COLORS.primary,
                },
              ]}
            >
              {submitting ? (
                <ActivityIndicator
                  color={active.status === "assigned" ? COLORS.text : COLORS.white}
                />
              ) : (
                <Text
                  style={[
                    styles.bigBtnText,
                    active.status === "assigned" && { color: COLORS.text },
                  ]}
                >
                  {active.status === "assigned"
                    ? "Confirm Store Pickup"
                    : active.status === "picked_up"
                    ? "Start Delivery (In Transit)"
                    : "Complete Delivery"}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    paddingVertical: 13,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  headerTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 20,
    color: COLORS.text,
  },
  liveSubRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 2,
  },
  headerSub: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.primaryDark,
  },
  callTopBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADII.md,
  },
  callTopText: {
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
  fsContainer: {
    flex: 1,
    backgroundColor: "#0F172A",
  },
  fsFooter: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 12,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  fsInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  fsStopTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.text,
  },
  fsStopAddr: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  fsCallBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
});
