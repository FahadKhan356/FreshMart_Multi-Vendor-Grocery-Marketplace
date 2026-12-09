import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import * as Haptics from "expo-haptics";
import {
  Crosshair,
  Layers,
  Maximize2,
  Minimize2,
  Minus,
  Navigation,
  Play,
  Pause,
  Plus,
  Route,
  Store,
  MapPin,
  CornerUpRight,
  ExternalLink,
} from "lucide-react-native";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";

export type MapLayerType = "street" | "dark" | "satellite";

export interface RouteInfo {
  distanceKm: number;
  durationMin: number;
  nextInstruction: string;
  nextDistanceM: number;
  coordinates: Array<[number, number]>; // [lat, lng]
}

interface RiderLiveMapProps {
  pickupLat: number;
  pickupLng: number;
  dropoffLat: number;
  dropoffLng: number;
  riderLat: number;
  riderLng: number;
  riderHeading: number;
  riderSpeedKmh: number;
  storeName: string;
  customerName: string;
  deliveryStatus: string;
  isGpsLive: boolean;
  isSimulating: boolean;
  onToggleSimulate: () => void;
  onOpenExternalMaps: () => void;
  onRouteCalculated?: (info: RouteInfo) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  height?: number;
}

function buildInteractiveLeafletHtml(init: {
  pickupLat: number;
  pickupLng: number;
  dropoffLat: number;
  dropoffLng: number;
  riderLat: number;
  riderLng: number;
  storeName: string;
  customerName: string;
}): string {
  const safeStore = init.storeName.replace(/['"<>&]/g, "");
  const safeCust = init.customerName.replace(/['"<>&]/g, "");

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
      background: #16A34A; border: 3px solid #FFFFFF;
      box-shadow: 0 0 0 8px rgba(22,163,74,0.28), 0 4px 12px rgba(0,0,0,0.35);
      display: flex; align-items: center; justify-content: center;
      transition: transform 0.35s ease;
    }
    .rider-arrow {
      width: 0; height: 0;
      border-left: 6px solid transparent;
      border-right: 6px solid transparent;
      border-bottom: 12px solid #FFFFFF;
      transform: translateY(-1px);
    }
    .stop-pin {
      width: 28px; height: 28px; border-radius: 10px;
      border: 2.5px solid #FFFFFF;
      box-shadow: 0 4px 10px rgba(0,0,0,0.3);
      display: flex; align-items: center; justify-content: center;
      font-size: 13px; font-weight: 800; color: #FFFFFF;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([${init.riderLat}, ${init.riderLng}], 14);

    var layers = {
      street: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }),
      dark: L.layerGroup([
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16 }),
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16 })
      ]),
      satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 })
    };
    var currentLayer = layers.street.addTo(map);

    var pickupCoords = [${init.pickupLat}, ${init.pickupLng}];
    var dropoffCoords = [${init.dropoffLat}, ${init.dropoffLng}];
    var riderCoords = [${init.riderLat}, ${init.riderLng}];
    var followRider = true;

    map.on('dragstart', function() {
      followRider = false;
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'follow_changed', follow: false }));
      }
    });

    var pickupIcon = L.divIcon({
      className: '',
      html: '<div class="stop-pin" style="background:#F59E0B;">S</div>',
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });
    var dropoffIcon = L.divIcon({
      className: '',
      html: '<div class="stop-pin" style="background:#14532D;">C</div>',
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });
    var riderIcon = L.divIcon({
      className: '',
      html: '<div id="riderPinEl" class="rider-pin"><div class="rider-arrow"></div></div>',
      iconSize: [34, 34],
      iconAnchor: [17, 17]
    });

    var pickupMarker = L.marker(pickupCoords, { icon: pickupIcon }).addTo(map).bindPopup('<b>Pickup:</b> ${safeStore}');
    var dropoffMarker = L.marker(dropoffCoords, { icon: dropoffIcon }).addTo(map).bindPopup('<b>Dropoff:</b> ${safeCust}');
    var riderMarker = L.marker(riderCoords, { icon: riderIcon, zIndexOffset: 1000 }).addTo(map);

    var routeBgLine = null;
    var routeFgLine = null;
    var lastRouteFetch = 0;

    function drawPolyline(latlngs) {
      if (routeBgLine) map.removeLayer(routeBgLine);
      if (routeFgLine) map.removeLayer(routeFgLine);
      routeBgLine = L.polyline(latlngs, { color: '#14532D', weight: 7, opacity: 0.35 }).addTo(map);
      routeFgLine = L.polyline(latlngs, { color: '#16A34A', weight: 4.5, opacity: 0.95 }).addTo(map);
    }

    function formatManeuver(step) {
      if (!step || !step.maneuver) return 'Continue on route';
      var t = step.maneuver.type || 'continue';
      var mod = step.maneuver.modifier ? ' ' + step.maneuver.modifier : '';
      var road = step.name ? ' onto ' + step.name : '';
      if (t === 'arrive') return 'Arrive at destination';
      if (t === 'depart') return 'Head' + mod + road;
      return (t.charAt(0).toUpperCase() + t.slice(1)) + mod + road;
    }

    function fetchOsrmRoute(fromLat, fromLng, toLat, toLng, force) {
      var now = Date.now();
      if (!force && now - lastRouteFetch < 8000) return;
      lastRouteFetch = now;
      var url = 'https://router.project-osrm.org/route/v1/driving/' +
        fromLng + ',' + fromLat + ';' + toLng + ',' + toLat +
        '?overview=full&geometries=geojson&steps=true';

      fetch(url)
        .then(function(r) { return r.json(); })
        .then(function(data) {
          if (data && data.routes && data.routes[0]) {
            var r = data.routes[0];
            var coords = r.geometry.coordinates.map(function(c) { return [c[1], c[0]]; });
            drawPolyline(coords);
            var leg = r.legs && r.legs[0];
            var step = leg && leg.steps && (leg.steps[1] || leg.steps[0]);
            var payload = {
              type: 'route_info',
              distanceKm: Math.round((r.distance / 1000) * 10) / 10,
              durationMin: Math.max(1, Math.round(r.duration / 60)),
              nextInstruction: formatManeuver(step),
              nextDistanceM: step ? Math.round(step.distance || 0) : 0,
              coordinates: coords
            };
            if (window.ReactNativeWebView) {
              window.ReactNativeWebView.postMessage(JSON.stringify(payload));
            }
          }
        })
        .catch(function() {
          drawPolyline([[fromLat, fromLng], [toLat, toLng]]);
        });
    }

    window.updateRiderPosition = function(lat, lng, heading, toLat, toLng, forceRoute) {
      riderCoords = [lat, lng];
      riderMarker.setLatLng(riderCoords);
      var el = document.getElementById('riderPinEl');
      if (el) el.style.transform = 'rotate(' + (heading || 0) + 'deg)';
      if (followRider) {
        map.panTo(riderCoords, { animate: true, duration: 0.4 });
      }
      fetchOsrmRoute(lat, lng, toLat, toLng, Boolean(forceRoute));
    };

    window.setMapLayer = function(name) {
      if (layers[name]) {
        map.removeLayer(currentLayer);
        currentLayer = layers[name].addTo(map);
      }
    };

    window.setFollowRider = function(val) {
      followRider = Boolean(val);
      if (followRider) {
        map.setView(riderCoords, Math.max(map.getZoom(), 15), { animate: true });
      }
    };

    window.fitAllMarkers = function() {
      followRider = false;
      var group = L.featureGroup([pickupMarker, dropoffMarker, riderMarker]);
      map.fitBounds(group.getBounds(), { padding: [46, 46] });
    };

    window.focusPoint = function(lat, lng, popupTarget) {
      followRider = false;
      map.setView([lat, lng], 16, { animate: true });
      if (popupTarget === 'pickup') pickupMarker.openPopup();
      if (popupTarget === 'dropoff') dropoffMarker.openPopup();
    };

    window.zoomMap = function(delta) {
      map.setZoom(map.getZoom() + delta);
    };

    // Initial route & bounds
    fetchOsrmRoute(${init.riderLat}, ${init.riderLng}, ${init.dropoffLat}, ${init.dropoffLng}, true);
    setTimeout(function() { window.fitAllMarkers(); }, 350);
  </script>
</body>
</html>`;
}

export function RiderLiveMap({
  pickupLat,
  pickupLng,
  dropoffLat,
  dropoffLng,
  riderLat,
  riderLng,
  riderHeading,
  riderSpeedKmh,
  storeName,
  customerName,
  deliveryStatus,
  isGpsLive,
  isSimulating,
  onToggleSimulate,
  onOpenExternalMaps,
  onRouteCalculated,
  isFullscreen = false,
  onToggleFullscreen,
  height = 310,
}: RiderLiveMapProps) {
  const webRef = useRef<WebView>(null);
  const [layer, setLayer] = useState<MapLayerType>("street");
  const [follow, setFollow] = useState<boolean>(true);
  const [routeInfo, setRouteInfo] = useState<RouteInfo | null>(null);
  const [mapReady, setMapReady] = useState(false);

  // Route target depends on stage: assigned -> pickup store, picked_up/in_transit -> customer dropoff
  const targetLat = deliveryStatus === "assigned" ? pickupLat : dropoffLat;
  const targetLng = deliveryStatus === "assigned" ? pickupLng : dropoffLng;

  const html = useMemo(
    () =>
      buildInteractiveLeafletHtml({
        pickupLat,
        pickupLng,
        dropoffLat,
        dropoffLng,
        riderLat,
        riderLng,
        storeName,
        customerName,
      }),
    // Only rebuild full HTML if the stops themselves change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pickupLat, pickupLng, dropoffLat, dropoffLng, storeName, customerName]
  );

  // Smoothly move rider marker without reloading WebView
  useEffect(() => {
    if (!mapReady) return;
    webRef.current?.injectJavaScript(
      `window.updateRiderPosition && window.updateRiderPosition(${riderLat}, ${riderLng}, ${riderHeading || 0}, ${targetLat}, ${targetLng}, false); true;`
    );
  }, [mapReady, riderLat, riderLng, riderHeading, targetLat, targetLng]);

  // Recalculate route immediately when delivery stage switches (pickup -> dropoff)
  useEffect(() => {
    if (!mapReady) return;
    webRef.current?.injectJavaScript(
      `window.updateRiderPosition && window.updateRiderPosition(${riderLat}, ${riderLng}, ${riderHeading || 0}, ${targetLat}, ${targetLng}, true); true;`
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deliveryStatus, mapReady]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === "route_info") {
        const info: RouteInfo = {
          distanceKm: msg.distanceKm,
          durationMin: msg.durationMin,
          nextInstruction: msg.nextInstruction,
          nextDistanceM: msg.nextDistanceM,
          coordinates: msg.coordinates || [],
        };
        setRouteInfo(info);
        onRouteCalculated?.(info);
      } else if (msg.type === "follow_changed") {
        setFollow(Boolean(msg.follow));
      }
    } catch {
      // ignore malformed messages
    }
  };

  const cycleLayer = () => {
    Haptics.selectionAsync().catch(() => {});
    const order: MapLayerType[] = ["street", "dark", "satellite"];
    const next = order[(order.indexOf(layer) + 1) % order.length];
    setLayer(next);
    webRef.current?.injectJavaScript(`window.setMapLayer && window.setMapLayer('${next}'); true;`);
  };

  const handleFollowToggle = () => {
    Haptics.selectionAsync().catch(() => {});
    setFollow(true);
    webRef.current?.injectJavaScript(`window.setFollowRider && window.setFollowRider(true); true;`);
  };

  const handleFitRoute = () => {
    Haptics.selectionAsync().catch(() => {});
    setFollow(false);
    webRef.current?.injectJavaScript(`window.fitAllMarkers && window.fitAllMarkers(); true;`);
  };

  const handleZoom = (delta: number) => {
    webRef.current?.injectJavaScript(`window.zoomMap && window.zoomMap(${delta}); true;`);
  };

  const handleFocusStop = (which: "pickup" | "dropoff") => {
    Haptics.selectionAsync().catch(() => {});
    setFollow(false);
    const lat = which === "pickup" ? pickupLat : dropoffLat;
    const lng = which === "pickup" ? pickupLng : dropoffLng;
    webRef.current?.injectJavaScript(
      `window.focusPoint && window.focusPoint(${lat}, ${lng}, '${which}'); true;`
    );
  };

  return (
    <View style={[styles.wrap, isFullscreen ? { flex: 1, borderRadius: 0 } : { height }, SHADOWS.card]}>
      <WebView
        ref={webRef}
        originWhitelist={["*"]}
        source={{ html, baseUrl: "https://freshmart.local" }}
        style={styles.webview}
        onLoadEnd={() => setMapReady(true)}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
      />

      {!mapReady && (
        <View style={styles.loaderOverlay}>
          <ActivityIndicator color={COLORS.primary} />
        </View>
      )}

      {/* Top Turn-by-Turn & Live GPS Banner */}
      <View style={styles.topOverlay} pointerEvents="box-none">
        <View style={styles.turnBanner}>
          <View style={styles.turnIconWrap}>
            <CornerUpRight size={16} color={COLORS.white} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.turnTitle} numberOfLines={1}>
              {routeInfo?.nextInstruction ||
                (deliveryStatus === "assigned" ? `Head to ${storeName}` : `Head to ${customerName}`)}
            </Text>
            <Text style={styles.turnMeta}>
              {routeInfo
                ? `${routeInfo.distanceKm} km • ${routeInfo.durationMin} min ETA`
                : "Calculating open-source road route..."}
            </Text>
          </View>
          <View style={[styles.gpsBadge, { backgroundColor: isGpsLive || isSimulating ? COLORS.primary : "#475569" }]}>
            <View style={styles.gpsDot} />
            <Text style={styles.gpsBadgeText}>
              {isSimulating ? "SIM" : isGpsLive ? `${Math.round(riderSpeedKmh)} km/h` : "GPS"}
            </Text>
          </View>
        </View>
      </View>

      {/* Right Floating Map Controls Rail */}
      <View style={styles.rightControls}>
        {onToggleFullscreen && (
          <TouchableOpacity onPress={onToggleFullscreen} style={styles.ctrlBtn} activeOpacity={0.85}>
            {isFullscreen ? (
              <Minimize2 size={16} color={COLORS.text} />
            ) : (
              <Maximize2 size={16} color={COLORS.text} />
            )}
          </TouchableOpacity>
        )}

        <TouchableOpacity onPress={cycleLayer} style={styles.ctrlBtn} activeOpacity={0.85}>
          <Layers size={16} color={layer === "street" ? COLORS.text : COLORS.primary} />
          <Text style={styles.layerTag}>{layer.slice(0, 3).toUpperCase()}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleFollowToggle}
          style={[styles.ctrlBtn, follow && styles.ctrlBtnActive]}
          activeOpacity={0.85}
        >
          <Crosshair size={16} color={follow ? COLORS.white : COLORS.text} />
        </TouchableOpacity>

        <TouchableOpacity onPress={handleFitRoute} style={styles.ctrlBtn} activeOpacity={0.85}>
          <Route size={16} color={COLORS.text} />
        </TouchableOpacity>

        {isFullscreen && (
          <View style={styles.zoomGroup}>
            <TouchableOpacity onPress={() => handleZoom(1)} style={styles.zoomBtn}>
              <Plus size={15} color={COLORS.text} />
            </TouchableOpacity>
            <View style={styles.zoomDivider} />
            <TouchableOpacity onPress={() => handleZoom(-1)} style={styles.zoomBtn}>
              <Minus size={15} color={COLORS.text} />
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Bottom Quick Action Bar on Map */}
      <View style={styles.bottomBar}>
        <TouchableOpacity onPress={() => handleFocusStop("pickup")} style={styles.bottomChip}>
          <Store size={13} color={COLORS.amberDark} />
          <Text style={styles.bottomChipText}>Pickup</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => handleFocusStop("dropoff")} style={styles.bottomChip}>
          <MapPin size={13} color={COLORS.primaryDark} />
          <Text style={styles.bottomChipText}>Dropoff</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onToggleSimulate}
          style={[styles.bottomChip, isSimulating && styles.simActiveChip]}
        >
          {isSimulating ? (
            <Pause size={13} color={COLORS.white} />
          ) : (
            <Play size={13} color={COLORS.blue} />
          )}
          <Text style={[styles.bottomChipText, isSimulating && { color: COLORS.white }]}>
            {isSimulating ? "Stop Sim" : "Sim Ride"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={onOpenExternalMaps} style={styles.extMapsChip}>
          <Navigation size={13} color={COLORS.white} />
          <Text style={styles.extMapsText}>Maps</Text>
          <ExternalLink size={11} color={COLORS.white} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: "100%",
    borderRadius: RADII.xl,
    overflow: "hidden",
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  webview: {
    flex: 1,
    backgroundColor: "#0F172A",
  },
  loaderOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(15,23,42,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  topOverlay: {
    position: "absolute",
    top: 10,
    left: 10,
    right: 10,
  },
  turnBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: RADII.md,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  turnIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  turnTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 12,
    color: COLORS.white,
  },
  turnMeta: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: "#BBF7D0",
    marginTop: 1,
  },
  gpsBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  gpsDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.white,
  },
  gpsBadgeText: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.white,
  },
  rightControls: {
    position: "absolute",
    right: 10,
    top: 72,
    gap: 7,
    alignItems: "center",
  },
  ctrlBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.95)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 4,
  },
  ctrlBtnActive: {
    backgroundColor: COLORS.primary,
  },
  layerTag: {
    fontFamily: FONTS.extrabold,
    fontSize: 7,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  zoomGroup: {
    backgroundColor: "rgba(255,255,255,0.95)",
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 4,
  },
  zoomBtn: {
    width: 38,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  zoomDivider: {
    height: 1,
    backgroundColor: COLORS.border,
  },
  bottomBar: {
    position: "absolute",
    left: 10,
    right: 10,
    bottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  bottomChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.96)",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  simActiveChip: {
    backgroundColor: COLORS.blue,
  },
  bottomChipText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.text,
  },
  extMapsChip: {
    marginLeft: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.forest,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADII.pill,
  },
  extMapsText: {
    fontFamily: FONTS.extrabold,
    fontSize: 11,
    color: COLORS.white,
  },
});
