import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Modal,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  MapPin,
  Map,
  ChevronDown,
  Bell,
  Search,
  Leaf,
  ShoppingBag,
  Store as StoreIcon,
  Zap,
  Clock,
  Star,
  ArrowRight,
  TrendingUp,
  CheckCircle2,
  Check,
  X,
} from "lucide-react-native";
import {
  Category,
  CustomerAddress,
  Product,
  RootStackParamList,
  Store,
} from "../types";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";
import { BrandLogo } from "../components/BrandLogo";
import { CategoryIcon } from "../components/CategoryIcon";
import { ProductCard } from "../components/ProductCard";
import { FlashDealsBanner } from "../components/FlashDealsBanner";
import { LocationPickerModal, PickedLocation } from "../components/LocationPickerModal";
import { DraggableBottomSheet } from "../components/DraggableBottomSheet";
import {
  ScrollReveal,
  ScrollRevealProvider,
  useScrollRevealController,
} from "../components/ScrollReveal";
import {
  ProductGridSkeleton,
  StoreHorizontalSkeleton,
} from "../components/SkeletonLoaders";
import { FALLBACK_CATEGORIES, FALLBACK_PRODUCTS, FALLBACK_STORES } from "../data/fallbackData";
import {
  getCustomerAddresses,
  getCustomerNotifications,
  getCustomerWishlistIds,
  getFlashDealProducts,
  getLiveCategories,
  getLiveProducts,
  getLiveStores,
} from "../lib/dataService";
import { useAuthStore } from "../store/authStore";

const SCREEN_WIDTH = Dimensions.get("window").width;
const CARD_WIDTH = (SCREEN_WIDTH - 42) / 2;

export function HomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, selectedAddressText, setSelectedAddressText } = useAuthStore();

  const [products, setProducts] = useState<Product[]>(FALLBACK_PRODUCTS);
  const [stores, setStores] = useState<Store[]>(FALLBACK_STORES);
  const [categories, setCategories] = useState<Category[]>(FALLBACK_CATEGORIES);
  const [flashDeals, setFlashDeals] = useState<Product[]>(
    FALLBACK_PRODUCTS.filter((p) => p.discountBadge).slice(0, 2)
  );
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [productFilter, setProductFilter] = useState<"all" | "organic" | "local">("all");
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [mapPickerOpen, setMapPickerOpen] = useState(false);
  const { onScroll, contextValue } = useScrollRevealController();

  const loadData = useCallback(async () => {
    try {
      const [liveProds, liveStores, liveCats, deals] = await Promise.all([
        getLiveProducts(),
        getLiveStores(),
        getLiveCategories(),
        getFlashDealProducts(),
      ]);
      if (liveProds.length > 0) setProducts(liveProds);
      if (liveStores.length > 0) setStores(liveStores);
      if (liveCats.length > 0) setCategories(liveCats);
      if (deals.length > 0) setFlashDeals(deals);

      if (user?.id) {
        const [wIds, addrs, notifs] = await Promise.all([
          getCustomerWishlistIds(user.id),
          getCustomerAddresses(user.id),
          getCustomerNotifications(user.id),
        ]);
        setWishlistIds(wIds);
        setAddresses(addrs);
        setUnreadCount(notifs.filter((n) => !n.is_read).length);
        if (addrs.length > 0 && selectedAddressText === "Select delivery address") {
          const def = addrs.find((a) => a.is_default) || addrs[0];
          setSelectedAddressText(`${def.address}${def.apartment ? `, ${def.apartment}` : ""}`);
        }
      }
    } catch {} finally {
      setInitialLoading(false);
    }
  }, [user?.id, selectedAddressText, setSelectedAddressText]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const filteredProducts = products.filter((p) => {
    if (productFilter === "organic") return p.organic;
    if (productFilter === "local") {
      return (p.origin || "").includes("NY") || (p.origin || "").includes("Brooklyn");
    }
    return true;
  });

  const navigateToTab = (tabName: string, params?: any) => {
    (navigation as any).navigate("MainTabs", { screen: tabName, params });
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {/* Sticky Mobile Header */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <BrandLogo size="sm" />
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() => setAddressModalOpen(true)}
              activeOpacity={0.85}
              style={styles.addressPill}
            >
              <MapPin size={13} color={COLORS.fresh[600]} />
              <Text style={styles.addressPillText} numberOfLines={1}>
                {selectedAddressText}
              </Text>
              <ChevronDown size={13} color={COLORS.slate[400]} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigateToTab("AccountTab", { tab: "notifications" })}
              style={styles.bellBtn}
            >
              <Bell size={18} color={COLORS.slate[700]} />
              {unreadCount > 0 ? (
                <View style={styles.bellBadge}>
                  <Text style={styles.bellBadgeText}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
                </View>
              ) : null}
            </TouchableOpacity>
          </View>
        </View>

        {/* Tappable Search Bar */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => navigation.navigate("Search")}
          style={styles.searchBar}
        >
          <Search size={16} color={COLORS.slate[400]} />
          <Text style={styles.searchPlaceholder}>
            Search organic produce, sourdough, local stores...
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollRevealProvider value={contextValue}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.fresh[600]}
            colors={[COLORS.fresh[600]]}
          />
        }
      >
        {/* Dark Emerald Hero Showcase */}
        <ScrollReveal delay={80} duration={660} distance={34} scaleFrom={0.95} triggerKey={user?.id || "guest"}>
          <View style={styles.heroCard}>
          <View style={styles.heroBody}>
            <View style={styles.heroPill}>
              <Leaf size={12} color={COLORS.fresh[400]} />
              <Text style={styles.heroPillText}>100% GUARANTEED FRESHNESS OR INSTANT REFUND</Text>
            </View>

            <Text style={styles.heroTitle}>
              Fresh Organic Groceries Delivered to Your Doorstep{" "}
              <Text style={styles.heroAccent}>in 30 Mins</Text>
            </Text>

            <Text style={styles.heroSub}>
              Shop directly from certified organic family farms, artisan sourdough bakeries, and wild seafood mongers harvested fresh this morning.
            </Text>

            <View style={styles.heroCtas}>
              <TouchableOpacity
                onPress={() => navigateToTab("CatalogTab")}
                activeOpacity={0.9}
                style={styles.heroPrimaryBtn}
              >
                <ShoppingBag size={15} color={COLORS.white} />
                <Text style={styles.heroPrimaryText}>Shop Fresh Now</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigateToTab("StoresTab")}
                activeOpacity={0.85}
                style={styles.heroSecondaryBtn}
              >
                <StoreIcon size={15} color={COLORS.emerald[300]} />
                <Text style={styles.heroSecondaryText}>Stores ({stores.length})</Text>
              </TouchableOpacity>
            </View>

            {/* Cold Chain Hero Visual */}
            <View style={styles.heroImageWrap}>
              <Image
                source={{
                  uri: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=800",
                }}
                style={styles.heroImage}
              />
              <View style={styles.coldChainPill}>
                <View style={styles.coldLeft}>
                  <View style={styles.coldIconBox}>
                    <Zap size={16} color={COLORS.emerald[400]} />
                  </View>
                  <View>
                    <Text style={styles.coldTitle}>Cold-Chain Speed Hub</Text>
                    <Text style={styles.coldSub}>Under 4°C temperature locked</Text>
                  </View>
                </View>
                <View style={styles.liveTag}>
                  <Text style={styles.liveTagText}>LIVE</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Quick Delivery Stats Strip */}
          <View style={styles.statsBar}>
            <View style={styles.statItem}>
              <Clock size={14} color={COLORS.fresh[400]} />
              <View>
                <Text style={styles.statTitle}>30-min express</Text>
                <Text style={styles.statSub}>Rapid local dropoff</Text>
              </View>
            </View>
            <View style={styles.statItem}>
              <StoreIcon size={14} color={COLORS.fresh[400]} />
              <View>
                <Text style={styles.statTitle}>{stores.length} live stores</Text>
                <Text style={styles.statSub}>Verified grocers</Text>
              </View>
            </View>
            <View style={styles.statItem}>
              <Leaf size={14} color={COLORS.harvest[400]} />
              <View>
                <Text style={styles.statTitle}>100% Organic</Text>
                <Text style={styles.statSub}>Certified farm direct</Text>
              </View>
            </View>
            <View style={styles.statItem}>
              <Star size={14} color={COLORS.amber[400]} fill={COLORS.amber[400]} />
              <View>
                <Text style={styles.statTitle}>4.9/5 rating</Text>
                <Text style={styles.statSub}>85k+ reviews</Text>
              </View>
            </View>
          </View>
          </View>
        </ScrollReveal>

        {/* Flash Harvest Deals Banner */}
        <ScrollReveal delay={40} duration={650} distance={42} scaleFrom={0.94} triggerKey={user?.id || "guest"}>
          <FlashDealsBanner
            deals={flashDeals}
            onPressProduct={(productId) => navigation.navigate("ProductDetail", { productId })}
          />
        </ScrollReveal>

        {/* Popular Grocery Categories */}
        <ScrollReveal delay={40} duration={650} distance={38} triggerKey={user?.id || "guest"}>
          <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.kicker}>EXPLORE AISLE BY AISLE</Text>
              <Text style={styles.sectionTitle}>Popular Grocery Categories</Text>
            </View>
            <TouchableOpacity
              onPress={() => navigateToTab("CatalogTab")}
              style={styles.seeAllBtn}
            >
              <Text style={styles.seeAllText}>All</Text>
              <ArrowRight size={13} color={COLORS.fresh[600]} />
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catScroll}
          >
            {categories.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                activeOpacity={0.85}
                onPress={() => navigateToTab("CatalogTab", { category: cat.id })}
                style={styles.catCard}
              >
                <View style={[styles.catIconBox, { backgroundColor: cat.bgColor }]}>
                  <CategoryIcon name={cat.icon} size={20} color={cat.textColor} />
                </View>
                <Text style={styles.catName} numberOfLines={1}>
                  {cat.name}
                </Text>
                <Text style={styles.catCount}>{cat.itemCount} items</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          </View>
        </ScrollReveal>

        {/* Most Loved Groceries Grid */}
        <View style={styles.section}>
          <ScrollReveal delay={20} duration={600} distance={28} triggerKey={user?.id || "guest"}>
            <View style={styles.kickerRow}>
              <TrendingUp size={13} color={COLORS.fresh[600]} />
              <Text style={styles.kicker}>PICKED FRESH DAILY • LIVE SYNC</Text>
            </View>
            <Text style={styles.sectionTitle}>Brooklyn&apos;s Most Loved Groceries</Text>
          </ScrollReveal>

          {/* Segmented Filter Tabs */}
          <View style={styles.filterTabs}>
            {[
              { id: "all", label: `All Items (${products.length})` },
              { id: "organic", label: "100% Organic" },
              { id: "local", label: "Local NY Farms" },
            ].map((tab) => {
              const active = productFilter === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => setProductFilter(tab.id as any)}
                  style={[styles.filterTab, active && styles.filterTabActive]}
                >
                  <Text style={[styles.filterTabText, active && styles.filterTabTextActive]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* 2-Column Product Grid — skeleton while fetching, then scroll-triggered reveal */}
          {initialLoading ? (
            <ProductGridSkeleton count={4} />
          ) : (
            <View style={styles.productGrid}>
              {filteredProducts.map((product, idx) => (
                <ScrollReveal
                  key={product.id}
                  variant={idx % 2 === 0 ? "left" : "right"}
                  delay={idx % 2 === 1 ? 85 : 0}
                  duration={580}
                  distance={30}
                  scaleFrom={0.94}
                  triggerKey={`${user?.id || "guest"}-${productFilter}`}
                >
                  <ProductCard
                    product={product}
                    width={CARD_WIDTH}
                    initialWishlisted={wishlistIds.includes(product.id)}
                    onPress={() => navigation.navigate("ProductDetail", { productId: product.id })}
                  />
                </ScrollReveal>
              ))}
            </View>
          )}
        </View>

        {/* Featured Local Grocery Stores */}
        <ScrollReveal delay={40} duration={650} distance={42} triggerKey={user?.id || "guest"}>
          <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.kicker}>COMMUNITY PARTNER NETWORK</Text>
              <Text style={styles.sectionTitle}>Featured Local Stores</Text>
            </View>
            <TouchableOpacity
              onPress={() => navigateToTab("StoresTab")}
              style={styles.seeAllBtn}
            >
              <Text style={styles.seeAllText}>View All ({stores.length})</Text>
              <ArrowRight size={13} color={COLORS.fresh[600]} />
            </TouchableOpacity>
          </View>

          {initialLoading ? (
            <StoreHorizontalSkeleton count={2} />
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.storesScroll}
            >
              {stores.map((store) => (
              <TouchableOpacity
                key={store.id}
                activeOpacity={0.9}
                onPress={() => navigation.navigate("StoreDetail", { slug: store.slug })}
                style={styles.storeCard}
              >
                <View style={styles.storeBannerWrap}>
                  <Image source={{ uri: store.banner }} style={styles.storeBanner} />
                  <View style={styles.etaPill}>
                    <Text style={styles.etaText}>{store.deliveryTime}</Text>
                  </View>
                </View>

                <View style={styles.storeCardBody}>
                  <Image source={{ uri: store.logo }} style={styles.storeLogo} />
                  <View style={styles.storeNameRow}>
                    <Text style={styles.storeName} numberOfLines={1}>
                      {store.name}
                    </Text>
                    <View style={styles.storeRating}>
                      <Star size={12} color={COLORS.amber[500]} fill={COLORS.amber[400]} />
                      <Text style={styles.storeRatingText}>{store.rating}</Text>
                    </View>
                  </View>
                  <Text style={styles.storeDesc} numberOfLines={2}>
                    {store.description}
                  </Text>
                </View>

                <View style={styles.storeFooter}>
                  <Text style={styles.storeFee}>${store.deliveryFee.toFixed(2)} Delivery</Text>
                  <Text style={styles.visitText}>Visit Store →</Text>
                </View>
              </TouchableOpacity>
              ))}
            </ScrollView>
          )}
          </View>
        </ScrollReveal>

        {/* Freshness Guarantee Assurance Box */}
        <ScrollReveal delay={40} duration={660} distance={42} triggerKey={user?.id || "guest"}>
          <View style={styles.promiseCard}>
          <View style={styles.promiseBadge}>
            <Text style={styles.promiseBadgeText}>THE FRESHMART PROMISE</Text>
          </View>
          <Text style={styles.promiseTitle}>
            Every Apple, Loaf, and Egg Inspected Before Dispatch
          </Text>
          <Text style={styles.promiseDesc}>
            Our cold-chain couriers maintain sub-4°C thermal containers during transit. If any produce arrives bruised, sour, or warm, claim an instant refund with zero hassles.
          </Text>

          <View style={styles.promiseChecks}>
            {[
              "100% Instant Freshness Guarantee",
              "Regenerative & Zero Pesticide Farms",
              "Live Courier GPS & Temperature Logs",
            ].map((item, idx) => (
              <View key={idx} style={styles.promiseCheckRow}>
                <CheckCircle2 size={15} color={COLORS.fresh[400]} />
                <Text style={styles.promiseCheckText}>{item}</Text>
              </View>
            ))}
          </View>

          <TouchableOpacity
            onPress={() => navigation.navigate("Refunds")}
            activeOpacity={0.9}
            style={styles.promiseCta}
          >
            <Text style={styles.promiseCtaText}>View Refund &amp; Return Center</Text>
            <ArrowRight size={15} color={COLORS.white} />
          </TouchableOpacity>
          </View>
        </ScrollReveal>
      </ScrollView>
      </ScrollRevealProvider>

      {/* Delivery Address Picker Draggable Sheet */}
      <DraggableBottomSheet
        visible={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
      >
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Select Delivery Address</Text>
          <TouchableOpacity onPress={() => setAddressModalOpen(false)}>
            <X size={20} color={COLORS.slate[500]} />
          </TouchableOpacity>
        </View>

        {addresses.length === 0 ? (
          <Text style={styles.emptyAddrText}>
            No saved addresses yet. Add a delivery address in your Account settings.
          </Text>
        ) : (
          <View style={{ gap: 8, marginBottom: 14 }}>
            {addresses.map((addr) => {
              const text = `${addr.address}${addr.apartment ? `, ${addr.apartment}` : ""}`;
              const active = selectedAddressText === text;
              return (
                <TouchableOpacity
                  key={addr.id}
                  onPress={() => {
                    setSelectedAddressText(text);
                    setAddressModalOpen(false);
                  }}
                  style={[styles.addrOption, active && styles.addrOptionActive]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.addrOptionLabel}>{addr.label}</Text>
                    <Text style={styles.addrOptionText}>{text}</Text>
                    <Text style={styles.addrOptionSub}>
                      {addr.city}, {addr.state} {addr.zip_code}
                    </Text>
                  </View>
                  {active ? <Check size={16} color={COLORS.fresh[600]} /> : null}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <TouchableOpacity
          onPress={() => {
            setAddressModalOpen(false);
            setTimeout(() => setMapPickerOpen(true), 240);
          }}
          activeOpacity={0.9}
          style={styles.mapPickBtn}
        >
          <Map size={16} color={COLORS.white} />
          <Text style={styles.mapPickText}>Pick Location on OpenStreetMap</Text>
          <ArrowRight size={15} color={COLORS.white} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            setAddressModalOpen(false);
            navigateToTab("AccountTab", { tab: "addresses" });
          }}
          style={styles.manageAddrBtn}
        >
          <Text style={styles.manageAddrText}>Manage Saved Addresses</Text>
        </TouchableOpacity>
      </DraggableBottomSheet>

      <LocationPickerModal
        visible={mapPickerOpen}
        onClose={() => setMapPickerOpen(false)}
        onConfirm={(loc: PickedLocation) => {
          const shortDisplay = [loc.address, loc.city].filter(Boolean).join(", ");
          setSelectedAddressText(shortDisplay || loc.fullDisplay);
        }}
      />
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
    paddingTop: 6,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate[100],
    gap: 10,
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    justifyContent: "flex-end",
  },
  addressPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.slate[100],
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.full,
    maxWidth: 155,
  },
  addressPillText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.slate[800],
    flexShrink: 1,
  },
  bellBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.slate[100],
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  bellBadge: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: COLORS.rose[600],
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  bellBadgeText: {
    fontFamily: FONTS.extrabold,
    fontSize: 9,
    color: COLORS.white,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.slate[100],
    borderRadius: RADII.full,
    paddingHorizontal: 14,
    height: 42,
  },
  searchPlaceholder: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.slate[500],
  },
  scrollContent: {
    backgroundColor: COLORS.slate[50],
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 34,
  },
  heroCard: {
    backgroundColor: COLORS.emerald[900],
    borderRadius: RADII.xxl,
    overflow: "hidden",
    ...SHADOWS.dark,
  },
  heroBody: {
    padding: 18,
    gap: 12,
  },
  heroPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.full,
  },
  heroPillText: {
    fontFamily: FONTS.extrabold,
    fontSize: 9.5,
    color: COLORS.emerald[300],
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 25,
    color: COLORS.white,
    lineHeight: 31,
    letterSpacing: -0.5,
  },
  heroAccent: {
    color: COLORS.fresh[400],
  },
  heroSub: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.slate[300],
    lineHeight: 18,
  },
  heroCtas: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 2,
  },
  heroPrimaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: COLORS.fresh[600],
    paddingVertical: 12,
    borderRadius: RADII.md,
    ...SHADOWS.fresh,
  },
  heroPrimaryText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.white,
  },
  heroSecondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: RADII.md,
  },
  heroSecondaryText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.white,
  },
  heroImageWrap: {
    height: 150,
    borderRadius: RADII.lg,
    overflow: "hidden",
    marginTop: 4,
    position: "relative",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  coldChainPill: {
    position: "absolute",
    bottom: 10,
    left: 10,
    right: 10,
    backgroundColor: "rgba(15, 23, 42, 0.9)",
    borderRadius: RADII.md,
    padding: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  coldLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  coldIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "rgba(16, 185, 129, 0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  coldTitle: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.white,
  },
  coldSub: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: COLORS.slate[400],
  },
  liveTag: {
    backgroundColor: "rgba(16, 185, 129, 0.28)",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  liveTagText: {
    fontFamily: FONTS.extrabold,
    fontSize: 9.5,
    color: COLORS.emerald[300],
  },
  statsBar: {
    backgroundColor: COLORS.emerald[950],
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.08)",
    padding: 14,
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 12,
  },
  statItem: {
    width: "50%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  statTitle: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.white,
  },
  statSub: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: COLORS.slate[400],
  },
  section: {
    marginTop: 26,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  kickerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 2,
  },
  kicker: {
    fontFamily: FONTS.extrabold,
    fontSize: 10.5,
    color: COLORS.fresh[600],
    letterSpacing: 0.7,
  },
  sectionTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 19,
    color: COLORS.slate[900],
    letterSpacing: -0.3,
  },
  seeAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  seeAllText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.fresh[600],
  },
  catScroll: {
    gap: 10,
    paddingRight: 8,
  },
  catCard: {
    width: 104,
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    padding: 12,
    alignItems: "center",
  },
  catIconBox: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  catName: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.slate[900],
    textAlign: "center",
  },
  catCount: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: COLORS.slate[400],
    marginTop: 2,
  },
  filterTabs: {
    flexDirection: "row",
    backgroundColor: COLORS.slate[200],
    padding: 3,
    borderRadius: RADII.md,
    marginTop: 12,
    marginBottom: 14,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: "center",
  },
  filterTabActive: {
    backgroundColor: COLORS.white,
    ...SHADOWS.card,
  },
  filterTabText: {
    fontFamily: FONTS.semibold,
    fontSize: 11.5,
    color: COLORS.slate[600],
  },
  filterTabTextActive: {
    fontFamily: FONTS.bold,
    color: COLORS.slate[900],
  },
  productGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  storesScroll: {
    gap: 12,
    paddingRight: 8,
  },
  storeCard: {
    width: 248,
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    overflow: "hidden",
    ...SHADOWS.card,
  },
  storeBannerWrap: {
    height: 104,
    backgroundColor: COLORS.slate[100],
    position: "relative",
  },
  storeBanner: {
    width: "100%",
    height: "100%",
  },
  etaPill: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: "rgba(15, 23, 42, 0.82)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.full,
  },
  etaText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.white,
  },
  storeCardBody: {
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  storeLogo: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    borderWidth: 2,
    borderColor: COLORS.white,
    marginTop: -22,
    marginBottom: 6,
    backgroundColor: COLORS.white,
  },
  storeNameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  storeName: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.slate[900],
  },
  storeRating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  storeRatingText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.amber[600],
  },
  storeDesc: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.slate[500],
    marginTop: 4,
    lineHeight: 16,
  },
  storeFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
  },
  storeFee: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.slate[500],
  },
  visitText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.fresh[600],
  },
  promiseCard: {
    marginTop: 28,
    backgroundColor: COLORS.slate[900],
    borderRadius: RADII.xxl,
    padding: 20,
    gap: 10,
  },
  promiseBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(34, 197, 94, 0.2)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  promiseBadgeText: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.fresh[400],
    letterSpacing: 0.7,
  },
  promiseTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 20,
    color: COLORS.white,
    lineHeight: 26,
  },
  promiseDesc: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.slate[300],
    lineHeight: 18,
  },
  promiseChecks: {
    gap: 8,
    marginTop: 4,
  },
  promiseCheckRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: "rgba(30, 41, 59, 0.85)",
    borderWidth: 1,
    borderColor: COLORS.slate[700],
    borderRadius: RADII.md,
    padding: 11,
  },
  promiseCheckText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.white,
  },
  promiseCta: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: COLORS.fresh[600],
    paddingVertical: 13,
    borderRadius: RADII.md,
  },
  promiseCtaText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.white,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADII.xxl,
    borderTopRightRadius: RADII.xxl,
    padding: 20,
    paddingBottom: 32,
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
    color: COLORS.slate[900],
  },
  emptyAddrText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.slate[500],
    marginBottom: 16,
  },
  addrOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
  },
  addrOptionActive: {
    borderColor: COLORS.fresh[600],
    backgroundColor: COLORS.fresh[50],
  },
  addrOptionLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.fresh[600],
    textTransform: "uppercase",
  },
  addrOptionText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.slate[900],
  },
  addrOptionSub: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.slate[500],
  },
  manageAddrBtn: {
    backgroundColor: COLORS.slate[100],
    paddingVertical: 13,
    borderRadius: RADII.md,
    alignItems: "center",
  },
  mapPickBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.fresh[600],
    paddingVertical: 13,
    borderRadius: RADII.md,
    marginBottom: 10,
    ...SHADOWS.fresh,
  },
  mapPickText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.white,
  },
  manageAddrText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.slate[800],
  },
});
