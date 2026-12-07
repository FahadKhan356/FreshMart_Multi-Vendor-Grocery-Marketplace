import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
  Animated,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";
import {
  ArrowLeft,
  ShieldCheck,
  Star,
  Clock,
  MapPin,
  Percent,
  Search,
  X,
} from "lucide-react-native";
import { ActiveCoupon, Product, RootStackParamList, Store } from "../types";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";
import { ProductCard } from "../components/ProductCard";
import {
  ScrollReveal,
  ScrollRevealProvider,
  useScrollRevealController,
} from "../components/ScrollReveal";
import {
  getActiveCoupons,
  getCustomerWishlistIds,
  getLiveProducts,
  getLiveStoreBySlug,
} from "../lib/dataService";
import { useAuthStore } from "../store/authStore";

type Props = NativeStackScreenProps<RootStackParamList, "StoreDetail">;

const SCREEN_WIDTH = Dimensions.get("window").width;
const CARD_WIDTH = (SCREEN_WIDTH - 42) / 2;

export function StoreDetailScreen({ navigation, route }: Props) {
  const { slug } = route.params;
  const { user } = useAuthStore();

  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [activeCoupon, setActiveCoupon] = useState<ActiveCoupon | null>(null);
  const [activeTab, setActiveTab] = useState<"all" | "organic" | "flash">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const { onScroll, contextValue } = useScrollRevealController();
  const scrollY = useRef(new Animated.Value(0)).current;

  const bannerTranslateY = scrollY.interpolate({
    inputRange: [-120, 0, 220],
    outputRange: [-30, 0, 75],
    extrapolate: "clamp",
  });
  const bannerScale = scrollY.interpolate({
    inputRange: [-120, 0, 220],
    outputRange: [1.32, 1, 1.05],
    extrapolate: "clamp",
  });

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [liveStore, coupons] = await Promise.all([
          getLiveStoreBySlug(slug),
          getActiveCoupons(),
        ]);
        if (coupons.length > 0) setActiveCoupon(coupons[0]);
        if (liveStore) {
          setStore(liveStore);
          const prods = await getLiveProducts({ storeId: liveStore.id });
          setProducts(prods);
        }
        if (user?.id) {
          const ids = await getCustomerWishlistIds(user.id);
          setWishlistIds(ids);
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [slug, user?.id]);

  const filteredProducts = products.filter((p) => {
    const matchTab =
      activeTab === "all" ||
      (activeTab === "organic" && p.organic) ||
      (activeTab === "flash" && Boolean(p.discountBadge || p.originalPrice));
    const matchSearch =
      !search.trim() ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.description.toLowerCase().includes(search.toLowerCase());
    return matchTab && matchSearch;
  });

  if (loading) {
    return (
      <SafeAreaView style={styles.centerSafe}>
        <ActivityIndicator size="large" color={COLORS.fresh[600]} />
        <Text style={styles.loadingText}>Loading store inventory...</Text>
      </SafeAreaView>
    );
  }

  if (!store) {
    return (
      <SafeAreaView style={styles.centerSafe}>
        <Text style={styles.notFoundTitle}>Store Not Found</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backCta}>
          <Text style={styles.backCtaText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollRevealProvider value={contextValue}>
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true, listener: onScroll as any }
        )}
        scrollEventThrottle={16}
      >
        {/* Hero Banner with Scroll-Linked Parallax & Pull-to-Zoom */}
        <View style={styles.heroWrap}>
          <Animated.Image
            source={{ uri: store.banner }}
            style={[
              styles.heroBanner,
              { transform: [{ translateY: bannerTranslateY }, { scale: bannerScale }] },
            ]}
          />
          <LinearGradient
            colors={["rgba(2, 6, 23, 0.35)", "rgba(2, 6, 23, 0.85)"]}
            style={StyleSheet.absoluteFillObject}
          />
          <SafeAreaView edges={["top"]} style={styles.heroTopBar}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.circleBack}>
              <ArrowLeft size={20} color={COLORS.slate[900]} />
            </TouchableOpacity>
          </SafeAreaView>
        </View>

        <View style={styles.bodyWrap}>
          {/* Store Info Card */}
          <ScrollReveal delay={60} duration={650} distance={34} scaleFrom={0.95}>
            <View style={styles.infoCard}>
            <View style={styles.logoHeader}>
              <Image source={{ uri: store.logo }} style={styles.logo} />
              <View style={{ flex: 1 }}>
                <View style={styles.titleRow}>
                  <Text style={styles.storeName}>{store.name}</Text>
                </View>
                <View style={styles.certBadge}>
                  <ShieldCheck size={12} color={COLORS.fresh[700]} />
                  <Text style={styles.certText}>Certified Local Partner</Text>
                </View>
              </View>
            </View>

            <Text style={styles.storeDesc}>{store.description}</Text>

            <View style={styles.metaWrap}>
              <View style={styles.metaItem}>
                <Star size={13} color={COLORS.amber[500]} fill={COLORS.amber[400]} />
                <Text style={styles.metaBold}>
                  {store.rating} ({store.reviewsCount} reviews)
                </Text>
              </View>
              <View style={styles.metaItem}>
                <Clock size={13} color={COLORS.fresh[600]} />
                <Text style={styles.metaText}>{store.deliveryTime} express</Text>
              </View>
              <View style={styles.metaItem}>
                <MapPin size={13} color={COLORS.slate[400]} />
                <Text style={styles.metaText} numberOfLines={1}>
                  {store.address}
                </Text>
              </View>
            </View>

            {/* Active Coupon Banner */}
            {activeCoupon ? (
              <View style={styles.couponBox}>
                <View style={styles.couponHeader}>
                  <Percent size={14} color={COLORS.fresh[600]} />
                  <Text style={styles.couponTitle}>
                    Save{" "}
                    {activeCoupon.discount_type === "percent"
                      ? `${activeCoupon.value}%`
                      : `$${activeCoupon.value.toFixed(2)}`}{" "}
                    on orders ${activeCoupon.min_order}+
                  </Text>
                </View>
                <Text style={styles.couponSub}>
                  Use promo code <Text style={styles.couponCode}>{activeCoupon.code}</Text> in Cart
                </Text>
              </View>
            ) : null}

            {/* In-store Search & Tabs */}
            <View style={styles.inStoreSearch}>
              <Search size={15} color={COLORS.slate[400]} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder={`Search inside ${store.name}...`}
                placeholderTextColor={COLORS.slate[400]}
                style={styles.inStoreInput}
              />
              {search.length > 0 ? (
                <TouchableOpacity onPress={() => setSearch("")}>
                  <X size={14} color={COLORS.slate[400]} />
                </TouchableOpacity>
              ) : null}
            </View>

            <View style={styles.tabsRow}>
              {[
                { id: "all", label: `All (${products.length})` },
                { id: "organic", label: "100% Organic" },
                { id: "flash", label: "Discounts" },
              ].map((t) => {
                const active = activeTab === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => setActiveTab(t.id as any)}
                    style={[styles.tabPill, active && styles.tabPillActive]}
                  >
                    <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            </View>
          </ScrollReveal>

          {/* Aisle Inventory */}
          <ScrollReveal delay={40} duration={600} distance={28}>
            <View style={styles.aisleHeader}>
              <Text style={styles.aisleTitle}>
                Aisle Inventory ({filteredProducts.length} items)
              </Text>
              <Text style={styles.aisleSub}>
                Delivered directly in refrigerated insulation packs
              </Text>
            </View>
          </ScrollReveal>

          {filteredProducts.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No items match your search in this store.</Text>
            </View>
          ) : (
            <View style={styles.grid}>
              {filteredProducts.map((p, idx) => (
                <ScrollReveal
                  key={p.id}
                  variant={idx % 2 === 0 ? "left" : "right"}
                  delay={idx % 2 === 1 ? 85 : 0}
                  duration={580}
                  distance={30}
                  scaleFrom={0.94}
                  triggerKey={`${activeTab}-${search}`}
                >
                  <ProductCard
                    product={p}
                    width={CARD_WIDTH}
                    initialWishlisted={wishlistIds.includes(p.id)}
                    onPress={() => navigation.navigate("ProductDetail", { productId: p.id })}
                  />
                </ScrollReveal>
              ))}
            </View>
          )}
        </View>
      </Animated.ScrollView>
      </ScrollRevealProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.slate[50],
  },
  centerSafe: {
    flex: 1,
    backgroundColor: COLORS.slate[50],
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingText: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.slate[500],
  },
  notFoundTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.slate[900],
  },
  backCta: {
    backgroundColor: COLORS.fresh[600],
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADII.md,
  },
  backCtaText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.white,
  },
  scrollContent: {
    paddingBottom: 36,
  },
  heroWrap: {
    height: 210,
    backgroundColor: COLORS.slate[900],
    position: "relative",
  },
  heroBanner: {
    width: "100%",
    height: "100%",
  },
  heroTopBar: {
    position: "absolute",
    top: 8,
    left: 16,
  },
  circleBack: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  bodyWrap: {
    paddingHorizontal: 16,
    marginTop: -44,
  },
  infoCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xxl,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    padding: 18,
    gap: 12,
    ...SHADOWS.card,
  },
  logoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  logo: {
    width: 60,
    height: 60,
    borderRadius: RADII.lg,
    borderWidth: 2,
    borderColor: COLORS.white,
    backgroundColor: COLORS.slate[100],
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  storeName: {
    fontFamily: FONTS.extrabold,
    fontSize: 19,
    color: COLORS.slate[900],
    letterSpacing: -0.3,
  },
  certBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    backgroundColor: COLORS.fresh[100],
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.full,
    marginTop: 4,
  },
  certText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.fresh[700],
  },
  storeDesc: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.slate[600],
    lineHeight: 18,
  },
  metaWrap: {
    gap: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  metaBold: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.amber[600],
  },
  metaText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.slate[600],
    flex: 1,
  },
  couponBox: {
    backgroundColor: COLORS.fresh[50],
    borderWidth: 1,
    borderColor: COLORS.fresh[200],
    borderRadius: RADII.lg,
    padding: 12,
    gap: 3,
  },
  couponHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  couponTitle: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.fresh[800],
  },
  couponSub: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.fresh[700],
  },
  couponCode: {
    fontFamily: FONTS.extrabold,
  },
  inStoreSearch: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.slate[100],
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    height: 40,
  },
  inStoreInput: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.slate[900],
  },
  tabsRow: {
    flexDirection: "row",
    gap: 8,
  },
  tabPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADII.md,
    backgroundColor: COLORS.slate[100],
    alignItems: "center",
  },
  tabPillActive: {
    backgroundColor: COLORS.fresh[600],
  },
  tabText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.slate[600],
  },
  tabTextActive: {
    color: COLORS.white,
  },
  aisleHeader: {
    marginTop: 22,
    marginBottom: 12,
  },
  aisleTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.slate[900],
  },
  aisleSub: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.slate[500],
    marginTop: 2,
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    padding: 28,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.slate[500],
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
});
