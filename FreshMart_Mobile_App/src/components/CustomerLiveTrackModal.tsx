import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import Constants from "expo-constants";
import {
  X,
  Phone,
  Bike,
  Thermometer,
  Layers,
  Route,
  Radio,
  MapPin,
} from "lucide-react-native";
import { COLORS, FONTS } from "../theme/theme";

interface LiveTrackData {
  deliveryId: string;
  orderNumber: string;
  orderStatus: string;
  storeName: string;
  status: string;
  riderName: string;
  riderPhone: string;
  riderVehicle: string;
  pickupAddress: string;
  dropoffAddress: string;
  pickupLat: number;
  pickupLng: number;
  dropoffLat: number;
  dropoffLng: number;
  riderLat: number | null;
  riderLng: number | null;
  riderHeading: number;
  riderSpeedKmh: number;
  bagTempCelsius: number;
  lastLocationAt: string | null;
}

interface Props {
  visible: boolean;
  orderId: string | null;
  orderNumber: string;
  onClose: () => void;
}

function resolveApiBase(): string {
  const configured = (process.env.EXPO_PUBLIC_API_BASE_URL || "").trim().replace(/\/+$/, "");
  if (configured && !configured.includes("localhost") && !configured.includes("127.0.0.1")) {
    return configured;
  }
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
    (Constants as any).manifest?.debuggerHost ||
    "";
  if (typeof hostUri === "string" && hostUri.length > 0) {
    const host = hostUri.split(":")[0];
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      return `http://${host}:3000`;
    }
  }
  return Platform.OS === "android" ? "http://10.0.2.2:3000" : "http://localhost:3000";
}

function getStageProgress(status: string): { pct: number; label: string } {
  const s = (status || "").toLowerCase();
  if (s === "delivered" || s === "completed") return { pct: 100, label: "Delivered" };
  if (s === "in_transit" || s === "out_for_delivery") return { pct: 78, label: "Rider On The Way" };
  if (s === "picked_up") return { pct: 55, label: "Picked Up From Store" };
  if (s === "assigned" || s === "preparing" || s === "ready") return { pct: 32, label: "Rider Assigned" };
  return { pct: 18, label: "Order Confirmed" };
}

function buildCustomerMapHtml(t: LiveTrackData): string {
  const rLat = t.riderLat ?? t.pickupLat;
  const rLng = t.riderLng ?? t.pickupLng;
  const safeStore = (t.storeName || "Store").replace(/['"<>&]/g, "");

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; height: 100%; width: 100%; background: #0f172a; }
    .leaflet-control-attribution { display: none !important; }
    .rider-pin {
      width: 34px; height: 34px; border-radius: 50%;
      background: #16A34A; border: 3px solid #fff;
      box-shadow: 0 0 0 8px rgba(22,163,74,0.28), 0 4px 12px rgba(0,0,0,0.35);
      display: flex; align-items: center; justify-content: center;
      transition: transform 0.35s ease;
    }
    .rider-arrow {
      width: 0; height: 0;
      border-left: 6px solid transparent;
      border-right: 6px solid transparent;
      border-bottom: 12px solid #fff;
      transform: translateY(-1px);
    }
    .stop-pin {
      width: 28px; height: 28px; border-radius: 10px;
      border: 2.5px solid #fff;
      box-shadow: 0 4px 10px rgba(0,0,0,0.3);
      display: flex; align-items: center; justify-content: center;
      font-size: 12px; font-weight: 800; color: #fff;
      font-family: -apple-system, sans-serif;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([${rLat}, ${rLng}], 14);
    var layers = {
      street: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }),
      dark: L.layerGroup([
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16 }),
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16 })
      ]),
      satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 })
    };
    var currentLayer = layers.street.addTo(map);

    var pickupMarker = L.marker([${t.pickupLat}, ${t.pickupLng}], {
      icon: L.divIcon({ className: '', html: '<div class="stop-pin" style="background:#F59E0B;">S</div>', iconSize: [28,28], iconAnchor: [14,14] })
    }).addTo(map).bindPopup('<b>Store:</b> ${safeStore}');

    var homeMarker = L.marker([${t.dropoffLat}, ${t.dropoffLng}], {
      icon: L.divIcon({ className: '', html: '<div class="stop-pin" style="background:#14532D;">H</div>', iconSize: [28,28], iconAnchor: [14,14] })
    }).addTo(map).bindPopup('<b>Your Delivery Address</b>');

    var riderMarker = L.marker([${rLat}, ${rLng}], {
      icon: L.divIcon({ className: '', html: '<div id="rPin" class="rider-pin"><div class="rider-arrow"></div></div>', iconSize: [34,34], iconAnchor: [17,17] }),
      zIndexOffset: 1000
    }).addTo(map);

    var routeLine = null;
    var routeBg = null;
    var lastFetch = 0;

    function fetchRoute(fromLat, fromLng, toLat, toLng, force) {
      var now = Date.now();
      if (!force && now - lastFetch < 7000) return;
      lastFetch = now;
      fetch('https://router.project-osrm.org/route/v1/driving/' + fromLng + ',' + fromLat + ';' + toLng + ',' + toLat + '?overview=full&geometries=geojson')
        .then(function(r){ return r.json(); })
        .then(function(d){
          if (d && d.routes && d.routes[0]) {
            var r = d.routes[0];
            var coords = r.geometry.coordinates.map(function(c){ return [c[1], c[0]]; });
            if (routeBg) map.removeLayer(routeBg);
            if (routeLine) map.removeLayer(routeLine);
            routeBg = L.polyline(coords, { color: '#14532D', weight: 7, opacity: 0.35 }).addTo(map);
            routeLine = L.polyline(coords, { color: '#16A34A', weight: 4.5 }).addTo(map);
            if (window.ReactNativeWebView) {
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'eta',
                distanceKm: Math.round((r.distance / 1000) * 10) / 10,
                durationMin: Math.max(1, Math.round(r.duration / 60))
              }));
            }
          }
        }).catch(function(){});
    }

    window.moveRider = function(lat, lng, heading) {
      riderMarker.setLatLng([lat, lng]);
      var el = document.getElementById('rPin');
      if (el) el.style.transform = 'rotate(' + (heading || 0) + 'deg)';
      fetchRoute(lat, lng, ${t.dropoffLat}, ${t.dropoffLng}, false);
    };

    window.setLayer = function(name) {
      if (layers[name]) {
        map.removeLayer(currentLayer);
        currentLayer = layers[name].addTo(map);
      }
    };

    window.fitAll = function() {
      var group = L.featureGroup([pickupMarker, homeMarker, riderMarker]);
      map.fitBounds(group.getBounds(), { padding: [46, 46] });
    };

    fetchRoute(${rLat}, ${rLng}, ${t.dropoffLat}, ${t.dropoffLng}, true);
    setTimeout(function(){ window.fitAll(); }, 350);
  </script>
</body>
</html>`;
}

export function CustomerLiveTrackModal({ visible, orderId, orderNumber, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const topPad = Math.max(insets.top, 52);
  const bottomPad = Math.max(insets.bottom, 20);

  const webRef = useRef<WebView>(null);
  const [track, setTrack] = useState<LiveTrackData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [layer, setLayer] = useState<"street" | "dark" | "satellite">("street");
  const [eta, setEta] = useState<{ distanceKm: number; durationMin: number } | null>(null);

  const fetchTracking = useCallback(async () => {
    if (!orderId) return;
    const base = resolveApiBase();
    try {
      let res: Response;
      try {
        res = await fetch(`${base}/api/mobile/courier?view=track&orderId=${orderId}`);
      } catch {
        res = await fetch(`http://localhost:3000/api/mobile/courier?view=track&orderId=${orderId}`);
      }
      const data = await res.json();
      if (data?.success && data.tracking) {
        setTrack(data.tracking);
        setError(null);
      } else {
        setError(data?.error || "Waiting for a rider to be assigned to your order.");
      }
    } catch {
      setError("Unable to reach live tracking server right now.");
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (!visible || !orderId) return;
    setLoading(true);
    setMapReady(false);
    fetchTracking();
    const timer = setInterval(fetchTracking, 4000);
    return () => clearInterval(timer);
  }, [visible, orderId, fetchTracking]);

  useEffect(() => {
    if (!mapReady || !track) return;
    const rLat = track.riderLat ?? track.pickupLat;
    const rLng = track.riderLng ?? track.pickupLng;
    webRef.current?.injectJavaScript(
      `window.moveRider && window.moveRider(${rLat}, ${rLng}, ${track.riderHeading || 0}); true;`
    );
  }, [mapReady, track?.riderLat, track?.riderLng, track?.riderHeading, track?.pickupLat, track?.pickupLng]);

  const mapHtml = useMemo(
    () => (track ? buildCustomerMapHtml(track) : ""),
    // Only rebuild map when delivery changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [track?.deliveryId]
  );

  const handleMessage = (ev: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(ev.nativeEvent.data);
      if (msg.type === "eta") {
        setEta({ distanceKm: msg.distanceKm, durationMin: msg.durationMin });
      }
    } catch {
      // ignore
    }
  };

  const cycleLayer = () => {
    const order: Array<"street" | "dark" | "satellite"> = ["street", "dark", "satellite"];
    const next = order[(order.indexOf(layer) + 1) % order.length];
    setLayer(next);
    webRef.current?.injectJavaScript(`window.setLayer && window.setLayer('${next}'); true;`);
  };

  const stage = getStageProgress(track?.status || "assigned");

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, { paddingTop: topPad }]}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <View style={styles.livePillRow}>
              <Radio size={12} color="#34D399" />
              <Text style={styles.liveLabel}>LIVE RIDER TRACKING</Text>
            </View>
            <Text style={styles.headerTitle}>Order #{orderNumber}</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <X size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Map Area */}
        <View style={styles.mapArea}>
          {loading && !track ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={COLORS.fresh[500]} size="large" />
              <Text style={styles.centerText}>Locating your rider...</Text>
            </View>
          ) : !track ? (
            <View style={styles.centerBox}>
              <MapPin size={32} color="#34D399" />
              <Text style={styles.centerTitle}>Preparing Your Order</Text>
              <Text style={styles.centerText}>
                {error || "A FreshMart cold-chain rider will appear on the live map as soon as pickup is assigned."}
              </Text>
              <TouchableOpacity onPress={fetchTracking} style={styles.retryBtn}>
                <Text style={styles.retryBtnText}>Refresh Tracking</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <WebView
                ref={webRef}
                originWhitelist={["*"]}
                source={{ html: mapHtml, baseUrl: "https://freshmart.local" }}
                style={{ flex: 1, backgroundColor: "#0F172A" }}
                onLoadEnd={() => setMapReady(true)}
                onMessage={handleMessage}
                javaScriptEnabled
                domStorageEnabled
              />

              {/* Floating ETA Banner */}
              <View style={styles.etaBanner}>
                <Text style={styles.etaTitle}>
                  {eta ? `Arriving in ~${eta.durationMin} min` : stage.label}
                </Text>
                <Text style={styles.etaSub}>
                  {eta ? `${eta.distanceKm} km away • ` : ""}
                  {track.status.replace(/_/g, " ").toUpperCase()}
                </Text>
              </View>

              {/* Floating Map Controls */}
              <View style={styles.mapControls}>
                <TouchableOpacity onPress={cycleLayer} style={styles.ctrlBtn}>
                  <Layers size={16} color={COLORS.slate[900]} />
                  <Text style={styles.layerTag}>{layer.slice(0, 3).toUpperCase()}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => webRef.current?.injectJavaScript(`window.fitAll && window.fitAll(); true;`)}
                  style={styles.ctrlBtn}
                >
                  <Route size={16} color={COLORS.slate[900]} />
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>

        {/* Bottom Live Status & Rider Card */}
        {track && (
          <View style={[styles.bottomSheet, { paddingBottom: bottomPad }]}>
            {/* Progress */}
            <View style={{ gap: 6 }}>
              <View style={styles.stageRow}>
                <Text style={styles.stageLabel}>{stage.label}</Text>
                <View style={styles.tempBadge}>
                  <Thermometer size={12} color="#2563EB" />
                  <Text style={styles.tempText}>{track.bagTempCelsius.toFixed(1)}°C Cold Bag</Text>
                </View>
              </View>
              <View style={styles.trackBg}>
                <View style={[styles.trackFill, { width: `${stage.pct}%` }]} />
              </View>
            </View>

            {/* Rider Info */}
            <View style={styles.riderCard}>
              <View style={styles.riderAvatar}>
                <Bike size={20} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.riderName}>{track.riderName}</Text>
                <Text style={styles.riderMeta} numberOfLines={1}>
                  {track.riderVehicle} • {Math.round(track.riderSpeedKmh)} km/h
                </Text>
                <Text style={styles.routeMeta} numberOfLines={1}>
                  From {track.storeName}
                </Text>
              </View>
              {track.riderPhone ? (
                <TouchableOpacity
                  onPress={() => {
                    const clean = track.riderPhone.replace(/[^\d+]/g, "");
                    if (clean) Linking.openURL(`tel:${clean}`).catch(() => {});
                  }}
                  style={styles.callBtn}
                >
                  <Phone size={16} color="#FFFFFF" />
                  <Text style={styles.callBtnText}>Call</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#052E16",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingBottom: 14,
  },
  livePillRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  liveLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: "#34D399",
    letterSpacing: 0.7,
  },
  headerTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: "#FFFFFF",
    marginTop: 2,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  mapArea: {
    flex: 1,
    backgroundColor: "#0F172A",
  },
  centerBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    gap: 10,
  },
  centerTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 17,
    color: "#FFFFFF",
  },
  centerText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: "#CBD5E1",
    textAlign: "center",
    lineHeight: 19,
  },
  retryBtn: {
    marginTop: 6,
    backgroundColor: COLORS.fresh[600],
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
  },
  retryBtnText: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: "#FFFFFF",
  },
  etaBanner: {
    position: "absolute",
    top: 12,
    left: 12,
    right: 64,
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  etaTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: "#FFFFFF",
  },
  etaSub: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: "#BBF7D0",
    marginTop: 2,
  },
  mapControls: {
    position: "absolute",
    top: 12,
    right: 12,
    gap: 8,
  },
  ctrlBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.96)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  layerTag: {
    fontFamily: FONTS.extrabold,
    fontSize: 7,
    color: COLORS.slate[600],
  },
  bottomSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 16,
    gap: 14,
  },
  stageRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stageLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.slate[900],
  },
  tempBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tempText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: "#1D4ED8",
  },
  trackBg: {
    height: 7,
    borderRadius: 999,
    backgroundColor: COLORS.slate[100],
    overflow: "hidden",
  },
  trackFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: COLORS.fresh[600],
  },
  riderCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.slate[50],
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
  },
  riderAvatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.fresh[600],
    alignItems: "center",
    justifyContent: "center",
  },
  riderName: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.slate[900],
  },
  riderMeta: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.slate[600],
    marginTop: 1,
  },
  routeMeta: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.fresh[700],
    marginTop: 1,
  },
  callBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.fresh[600],
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 12,
  },
  callBtnText: {
    fontFamily: FONTS.extrabold,
    fontSize: 12,
    color: "#FFFFFF",
  },
});
