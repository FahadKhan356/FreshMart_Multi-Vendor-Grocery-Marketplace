import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Keyboard,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, WebViewMessageEvent } from "react-native-webview";
import * as Location from "expo-location";
import * as Haptics from "expo-haptics";
import {
  X,
  Search,
  MapPin,
  LocateFixed,
  Check,
  Navigation,
} from "lucide-react-native";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";

export interface PickedLocation {
  address: string;
  city: string;
  state: string;
  zipCode: string;
  fullDisplay: string;
  lat: number;
  lng: number;
}

interface LocationPickerModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (location: PickedLocation) => void;
  initialLat?: number;
  initialLng?: number;
}

interface SearchSuggestion {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: Record<string, string>;
}

const DEFAULT_LAT = 40.6782; // Brooklyn, NY
const DEFAULT_LNG = -73.9442;

function parseNominatimAddress(data: any, lat: number, lng: number): PickedLocation {
  const addr = data?.address || {};
  const houseNumber = addr.house_number || "";
  const road =
    addr.road ||
    addr.pedestrian ||
    addr.neighbourhood ||
    addr.suburb ||
    addr.amenity ||
    "";
  const street = [houseNumber, road].filter(Boolean).join(" ").trim();
  const city =
    addr.city ||
    addr.town ||
    addr.village ||
    addr.municipality ||
    addr.county ||
    addr.suburb ||
    "";
  const state = addr.state || addr.region || "";
  const zipCode = addr.postcode || "";

  const fallbackFirstPart =
    typeof data?.display_name === "string"
      ? data.display_name.split(",").slice(0, 2).join(", ").trim()
      : `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

  return {
    address: street || fallbackFirstPart,
    city: city || "Brooklyn",
    state: state || "NY",
    zipCode: zipCode || "11217",
    fullDisplay: data?.display_name || `${street}, ${city}`.trim(),
    lat,
    lng,
  };
}

function buildLeafletHtml(lat: number, lng: number): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #f1f5f9; }
    .fresh-pin {
      width: 34px; height: 34px;
      border-radius: 50% 50% 50% 0;
      background: #16a34a;
      transform: rotate(-45deg);
      border: 3px solid #ffffff;
      box-shadow: 0 4px 12px rgba(20, 83, 45, 0.45);
      display: flex; align-items: center; justify-content: center;
    }
    .fresh-pin-inner {
      width: 10px; height: 10px;
      border-radius: 50%;
      background: #ffffff;
      transform: rotate(45deg);
    }
    .leaflet-control-attribution { font-size: 9px !important; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const map = L.map('map', { zoomControl: false }).setView([${lat}, ${lng}], 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: '',
      html: '<div class="fresh-pin"><div class="fresh-pin-inner"></div></div>',
      iconSize: [34, 34],
      iconAnchor: [17, 34],
    });

    const marker = L.marker([${lat}, ${lng}], { draggable: true, icon: pinIcon }).addTo(map);

    function notify(latlng) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'pin_moved',
          lat: latlng.lat,
          lng: latlng.lng
        }));
      }
    }

    marker.on('dragend', function() {
      notify(marker.getLatLng());
    });

    map.on('click', function(e) {
      marker.setLatLng(e.latlng);
      notify(e.latlng);
    });

    window.moveMapTo = function(newLat, newLng, zoom) {
      map.flyTo([newLat, newLng], zoom || 16, { duration: 0.7 });
      marker.setLatLng([newLat, newLng]);
    };
  </script>
</body>
</html>`;
}

export function LocationPickerModal({
  visible,
  onClose,
  onConfirm,
  initialLat = DEFAULT_LAT,
  initialLng = DEFAULT_LNG,
}: LocationPickerModalProps) {
  const insets = useSafeAreaInsets();
  const webViewRef = useRef<WebView>(null);
  const [coords, setCoords] = useState({ lat: initialLat, lng: initialLng });
  const [picked, setPicked] = useState<PickedLocation | null>(null);
  const [resolving, setResolving] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);

  const [searchText, setSearchText] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [searching, setSearching] = useState(false);

  const reverseGeocode = useCallback(async (lat: number, lng: number) => {
    setResolving(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${lat}&lon=${lng}`,
        {
          headers: {
            Accept: "application/json",
            "User-Agent": "FreshMartCustomerApp/1.0",
          },
        }
      );
      if (res.ok) {
        const data = await res.json();
        setPicked(parseNominatimAddress(data, lat, lng));
      } else {
        setPicked({
          address: `Pinned Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          city: "",
          state: "",
          zipCode: "",
          fullDisplay: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          lat,
          lng,
        });
      }
    } catch {
      setPicked({
        address: `Pinned Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
        city: "",
        state: "",
        zipCode: "",
        fullDisplay: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        lat,
        lng,
      });
    } finally {
      setResolving(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      reverseGeocode(coords.lat, coords.lng);
    }
  }, [visible]);

  useEffect(() => {
    const q = searchText.trim();
    if (q.length < 3) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&q=${encodeURIComponent(q)}`,
          {
            headers: {
              Accept: "application/json",
              "User-Agent": "FreshMartCustomerApp/1.0",
            },
          }
        );
        if (res.ok) {
          const list = await res.json();
          setSuggestions(Array.isArray(list) ? list : []);
        }
      } catch {
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 380);

    return () => clearTimeout(timer);
  }, [searchText]);

  const moveMapTo = (lat: number, lng: number, zoom = 16) => {
    setCoords({ lat, lng });
    webViewRef.current?.injectJavaScript(`window.moveMapTo(${lat}, ${lng}, ${zoom}); true;`);
  };

  const handleSelectSuggestion = (item: SearchSuggestion) => {
    Keyboard.dismiss();
    const lat = parseFloat(item.lat);
    const lng = parseFloat(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    setSuggestions([]);
    setSearchText("");
    moveMapTo(lat, lng, 16);
    setPicked(parseNominatimAddress(item, lat, lng));
    Haptics.selectionAsync().catch(() => {});
  };

  const handleUseCurrentLocation = async () => {
    setLocatingGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Location Permission Required",
          "Enable location permission in settings to pin your exact GPS address on the map."
        );
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = pos.coords;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      moveMapTo(latitude, longitude, 17);
      await reverseGeocode(latitude, longitude);
    } catch {
      Alert.alert("GPS Unavailable", "Could not detect your current GPS position. Tap anywhere on the map to pin your address.");
    } finally {
      setLocatingGps(false);
    }
  };

  const handleMapMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === "pin_moved" && typeof msg.lat === "number" && typeof msg.lng === "number") {
        Haptics.selectionAsync().catch(() => {});
        setCoords({ lat: msg.lat, lng: msg.lng });
        reverseGeocode(msg.lat, msg.lng);
      }
    } catch {}
  };

  const topPad = Math.max(insets.top, Platform.OS === "ios" ? 54 : 18);
  const bottomPad = Math.max(insets.bottom, 16);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={[styles.safe, { paddingTop: topPad }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <X size={20} color={COLORS.slate[800]} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Pick Delivery Location</Text>
            <Text style={styles.headerSub}>Tap or drag the green pin • OpenStreetMap</Text>
          </View>
        </View>

        {/* Search Bar Overlay */}
        <View style={styles.searchWrap}>
          <View style={styles.searchBox}>
            <Search size={16} color={COLORS.slate[400]} />
            <TextInput
              value={searchText}
              onChangeText={setSearchText}
              placeholder="Search street, area, or city..."
              placeholderTextColor={COLORS.slate[400]}
              style={styles.searchInput}
            />
            {searching ? (
              <ActivityIndicator size="small" color={COLORS.fresh[600]} />
            ) : searchText.length > 0 ? (
              <TouchableOpacity
                onPress={() => {
                  setSearchText("");
                  setSuggestions([]);
                }}
              >
                <X size={15} color={COLORS.slate[400]} />
              </TouchableOpacity>
            ) : null}
          </View>

          {suggestions.length > 0 ? (
            <View style={styles.suggestionsBox}>
              {suggestions.map((s) => (
                <TouchableOpacity
                  key={s.place_id}
                  onPress={() => handleSelectSuggestion(s)}
                  style={styles.suggestionRow}
                >
                  <MapPin size={14} color={COLORS.fresh[600]} />
                  <Text style={styles.suggestionText} numberOfLines={2}>
                    {s.display_name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
        </View>

        {/* Interactive Leaflet + OpenStreetMap WebView */}
        <View style={styles.mapContainer}>
          <WebView
            ref={webViewRef}
            source={{ html: buildLeafletHtml(initialLat, initialLng) }}
            onMessage={handleMapMessage}
            javaScriptEnabled
            domStorageEnabled
            originWhitelist={["*"]}
            style={styles.webview}
          />

          {/* Floating GPS Button */}
          <TouchableOpacity
            onPress={handleUseCurrentLocation}
            disabled={locatingGps}
            activeOpacity={0.9}
            style={styles.gpsBtn}
          >
            {locatingGps ? (
              <ActivityIndicator size="small" color={COLORS.fresh[600]} />
            ) : (
              <>
                <LocateFixed size={18} color={COLORS.fresh[600]} />
                <Text style={styles.gpsBtnText}>My Location</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Bottom Selected Address Card */}
        <View style={[styles.bottomCard, { paddingBottom: bottomPad }]}>
          <View style={styles.pinnedHeader}>
            <View style={styles.pinIconWrap}>
              <Navigation size={16} color={COLORS.fresh[600]} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.pinnedKicker}>SELECTED DELIVERY POINT</Text>
              {resolving ? (
                <View style={styles.resolvingRow}>
                  <ActivityIndicator size="small" color={COLORS.fresh[600]} />
                  <Text style={styles.resolvingText}>Fetching street address...</Text>
                </View>
              ) : (
                <>
                  <Text style={styles.pinnedAddr} numberOfLines={1}>
                    {picked?.address || "Tap on the map to choose a location"}
                  </Text>
                  <Text style={styles.pinnedMeta} numberOfLines={2}>
                    {picked
                      ? `${picked.city}${picked.state ? `, ${picked.state}` : ""} ${picked.zipCode}`.trim()
                      : `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`}
                  </Text>
                </>
              )}
            </View>
          </View>

          <TouchableOpacity
            disabled={!picked || resolving}
            onPress={() => {
              if (picked) {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                onConfirm(picked);
                onClose();
              }
            }}
            activeOpacity={0.9}
            style={[styles.confirmBtn, (!picked || resolving) && { opacity: 0.6 }]}
          >
            <Check size={18} color={COLORS.white} />
            <Text style={styles.confirmText}>Confirm This Location</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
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
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate[100],
    backgroundColor: COLORS.white,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.slate[100],
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 17,
    color: COLORS.slate[900],
  },
  headerSub: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.fresh[600],
  },
  searchWrap: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate[100],
    zIndex: 20,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.slate[100],
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 13.5,
    color: COLORS.slate[900],
  },
  suggestionsBox: {
    marginTop: 8,
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    overflow: "hidden",
    ...SHADOWS.card,
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate[100],
  },
  suggestionText: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.slate[700],
  },
  mapContainer: {
    flex: 1,
    position: "relative",
    backgroundColor: COLORS.slate[100],
  },
  webview: {
    flex: 1,
  },
  gpsBtn: {
    position: "absolute",
    bottom: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.white,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.full,
    borderWidth: 1,
    borderColor: COLORS.fresh[200],
    ...SHADOWS.card,
  },
  gpsBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.fresh[700],
  },
  bottomCard: {
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[200],
    padding: 16,
    gap: 14,
  },
  pinnedHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  pinIconWrap: {
    width: 42,
    height: 42,
    borderRadius: RADII.md,
    backgroundColor: COLORS.fresh[50],
    alignItems: "center",
    justifyContent: "center",
  },
  pinnedKicker: {
    fontFamily: FONTS.extrabold,
    fontSize: 9.5,
    color: COLORS.fresh[600],
    letterSpacing: 0.7,
  },
  resolvingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 4,
  },
  resolvingText: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.slate[500],
  },
  pinnedAddr: {
    fontFamily: FONTS.extrabold,
    fontSize: 14.5,
    color: COLORS.slate[900],
    marginTop: 2,
  },
  pinnedMeta: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.slate[500],
    marginTop: 1,
  },
  confirmBtn: {
    height: 50,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.fresh[600],
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    ...SHADOWS.fresh,
  },
  confirmText: {
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    color: COLORS.white,
  },
});
