import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Image,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Search, Star, Clock, MapPin, ArrowRight, X } from "lucide-react-native";
import { RootStackParamList, Store } from "../types";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";
import {
  ScrollReveal,
  ScrollRevealProvider,
  useScrollRevealController,
} from "../components/ScrollReveal";
import { StoreListSkeleton } from "../components/SkeletonLoaders";
import { FALLBACK_STORES } from "../data/fallbackData";
import { getLiveStores } from "../lib/dataService";

export function StoresScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [stores, setStores] = useState<Store[]>(FALLBACK_STORES);
  const [search, setSearch] = useState("");
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [focusKey, setFocusKey] = useState(0);
  const { onScroll, notifyAll, contextValue } = useScrollRevealController();

  const loadStores = useCallback(async () => {
    try {
      const live = await getLiveStores();
      if (live.length > 0) setStores(live);
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setFocusKey((k) => k + 1);
      loadStores();
      const t = setTimeout(notifyAll, 120);
      return () => clearTimeout(t);
    }, [loadStores, notifyAll])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadStores();
    setRefreshing(false);
  };

  const filtered = stores.filter((s) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.address.toLowerCase().includes(q)
    );
  });

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.kicker}>VERIFIED FARM DIRECT</Text>
        <Text style={styles.title}>Local Grocery Stores &amp; Farms</Text>
        <Text style={styles.subtitle}>
          Order directly from certified organic farms, artisan sourdough bakeries, and local grocers.
        </Text>

        <View style={styles.searchBox}>
          <Search size={15} color={COLORS.slate[400]} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search stores or neighborhoods..."
            placeholderTextColor={COLORS.slate[400]}
            style={styles.searchInput}
          />
          {search.length > 0 ? (
            <TouchableOpacity onPress={() => setSearch("")}>
              <X size={15} color={COLORS.slate[400]} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <ScrollRevealProvider value={contextValue}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.fresh[600]}
          />
        }
      >
        {initialLoading ? (
          <StoreListSkeleton count={3} />
        ) : filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>No stores matched &ldquo;{search}&rdquo;.</Text>
          </View>
        ) : (
          <View style={{ gap: 16 }}>
            {filtered.map((store, idx) => (
              <ScrollReveal
                key={store.id}
                delay={idx < 2 ? idx * 120 : 30}
                duration={640}
                distance={42}
                scaleFrom={0.93}
                triggerKey={`${focusKey}-${search}`}
              >
                <TouchableOpacity
                  activeOpacity={0.92}
                  onPress={() => navigation.navigate("StoreDetail", { slug: store.slug })}
                  style={styles.card}
                >
                <View style={styles.bannerWrap}>
                  <Image source={{ uri: store.banner }} style={styles.banner} />
                  <View style={styles.etaBadge}>
                    <Clock size={11} color={COLORS.fresh[400]} />
                    <Text style={styles.etaText}>{store.deliveryTime}</Text>
                  </View>
                </View>

                <View style={styles.body}>
                  <Image source={{ uri: store.logo }} style={styles.logo} />

                  <View style={styles.nameRow}>
                    <Text style={styles.name}>{store.name}</Text>
                    <View style={styles.ratingRow}>
                      <Star size={13} color={COLORS.amber[500]} fill={COLORS.amber[400]} />
                      <Text style={styles.rating}>{store.rating}</Text>
                      <Text style={styles.reviewsCount}>({store.reviewsCount})</Text>
                    </View>
                  </View>

                  <View style={styles.addrRow}>
                    <MapPin size={12} color={COLORS.slate[400]} />
                    <Text style={styles.addrText} numberOfLines={1}>
                      {store.address} ({store.distance})
                    </Text>
                  </View>

                  <Text style={styles.desc} numberOfLines={2}>
                    {store.description}
                  </Text>

                  <View style={styles.tagsRow}>
                    {store.tags.map((tag, i) => (
                      <View key={i} style={styles.tag}>
                        <Text style={styles.tagText}>{tag}</Text>
                      </View>
                    ))}
                  </View>
                </View>

                <View style={styles.footer}>
                  <Text style={styles.footerMeta}>
                    ${store.deliveryFee.toFixed(2)} Delivery • Min ${store.minOrder.toFixed(0)}
                  </Text>
                  <View style={styles.enterRow}>
                    <Text style={styles.enterText}>Enter Store</Text>
                    <ArrowRight size={14} color={COLORS.fresh[600]} />
                  </View>
                </View>
                </TouchableOpacity>
              </ScrollReveal>
            ))}
          </View>
        )}
      </ScrollView>
      </ScrollRevealProvider>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  header: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate[100],
  },
  kicker: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.fresh[600],
    letterSpacing: 0.8,
  },
  title: {
    fontFamily: FONTS.extrabold,
    fontSize: 21,
    color: COLORS.slate[900],
    marginTop: 2,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.slate[500],
    marginTop: 3,
    lineHeight: 17,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.slate[100],
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    height: 42,
    marginTop: 12,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.slate[900],
  },
  content: {
    flexGrow: 1,
    backgroundColor: COLORS.slate[50],
    padding: 16,
    paddingBottom: 32,
  },
  emptyBox: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    padding: 32,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.slate[500],
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    overflow: "hidden",
    ...SHADOWS.card,
  },
  bannerWrap: {
    height: 136,
    backgroundColor: COLORS.slate[100],
    position: "relative",
  },
  banner: {
    width: "100%",
    height: "100%",
  },
  etaBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(15, 23, 42, 0.84)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.full,
  },
  etaText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.white,
  },
  body: {
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  logo: {
    width: 52,
    height: 52,
    borderRadius: RADII.lg,
    borderWidth: 2,
    borderColor: COLORS.white,
    marginTop: -26,
    marginBottom: 8,
    backgroundColor: COLORS.white,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  name: {
    flex: 1,
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.slate[900],
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  rating: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.amber[600],
  },
  reviewsCount: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.slate[400],
  },
  addrRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 5,
  },
  addrText: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.slate[500],
  },
  desc: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.slate[600],
    marginTop: 6,
    lineHeight: 17,
  },
  tagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 10,
  },
  tag: {
    backgroundColor: COLORS.slate[100],
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tagText: {
    fontFamily: FONTS.semibold,
    fontSize: 10,
    color: COLORS.slate[600],
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.slate[50],
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
  },
  footerMeta: {
    fontFamily: FONTS.semibold,
    fontSize: 11.5,
    color: COLORS.slate[500],
  },
  enterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  enterText: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.fresh[600],
  },
});
