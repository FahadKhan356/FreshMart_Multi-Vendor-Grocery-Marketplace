import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  Image,
  Dimensions,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useRoute, RouteProp, useFocusEffect } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  Search,
  SlidersHorizontal,
  Leaf,
  Percent,
  LayoutGrid,
  List,
  X,
  Plus,
  Check,
} from "lucide-react-native";
import { Category, MainTabParamList, Product, RootStackParamList, Store } from "../types";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";
import { ProductCard } from "../components/ProductCard";
import { DraggableBottomSheet } from "../components/DraggableBottomSheet";
import {
  ScrollReveal,
  ScrollRevealProvider,
  useScrollRevealController,
} from "../components/ScrollReveal";
import { ProductGridSkeleton } from "../components/SkeletonLoaders";
import { FALLBACK_CATEGORIES, FALLBACK_PRODUCTS, FALLBACK_STORES } from "../data/fallbackData";
import {
  getCustomerWishlistIds,
  getLiveCategories,
  getLiveProducts,
  getLiveStores,
} from "../lib/dataService";
import { useAuthStore } from "../store/authStore";
import { useCartStore } from "../store/cartStore";
import { formatPrice } from "../utils/format";

const SCREEN_WIDTH = Dimensions.get("window").width;
const CARD_WIDTH = (SCREEN_WIDTH - 42) / 2;

export function CatalogScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<MainTabParamList, "CatalogTab">>();
  const { user } = useAuthStore();
  const addItem = useCartStore((s) => s.addItem);

  const [products, setProducts] = useState<Product[]>(FALLBACK_PRODUCTS);
  const [categories, setCategories] = useState<Category[]>(FALLBACK_CATEGORIES);
  const [stores, setStores] = useState<Store[]>(FALLBACK_STORES);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);

  const [selectedCategory, setSelectedCategory] = useState<string>(route.params?.category || "all");
  const [selectedStore, setSelectedStore] = useState<string>(route.params?.store || "all");
  const [organicOnly, setOrganicOnly] = useState(false);
  const [dealsOnly, setDealsOnly] = useState(Boolean(route.params?.discount));
  const [searchQuery, setSearchQuery] = useState(route.params?.query || "");
  const [maxPrice, setMaxPrice] = useState<number>(50);
  const [sortBy, setSortBy] = useState<"featured" | "rating" | "price-low" | "price-high">("featured");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { onScroll, notifyAll, contextValue } = useScrollRevealController();

  useEffect(() => {
    if (route.params?.category !== undefined) setSelectedCategory(route.params.category || "all");
    if (route.params?.store !== undefined) setSelectedStore(route.params.store || "all");
    if (route.params?.discount !== undefined) setDealsOnly(Boolean(route.params.discount));
    if (route.params?.query !== undefined) setSearchQuery(route.params.query || "");
  }, [route.params]);

  const loadData = useCallback(async () => {
    try {
      const [liveProds, liveCats, liveStores] = await Promise.all([
        getLiveProducts(),
        getLiveCategories(),
        getLiveStores(),
      ]);
      if (liveProds.length > 0) setProducts(liveProds);
      if (liveCats.length > 0) setCategories(liveCats);
      if (liveStores.length > 0) setStores(liveStores);
      if (user?.id) {
        getCustomerWishlistIds(user.id).then(setWishlistIds);
      }
    } finally {
      setInitialLoading(false);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      loadData();
      const t = setTimeout(notifyAll, 120);
      return () => clearTimeout(t);
    }, [loadData, notifyAll])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const resetFilters = () => {
    setSelectedCategory("all");
    setSelectedStore("all");
    setOrganicOnly(false);
    setDealsOnly(false);
    setSearchQuery("");
    setMaxPrice(50);
    setSortBy("featured");
  };

  const filteredProducts = products
    .filter((p) => {
      if (selectedCategory !== "all" && p.category !== selectedCategory) return false;
      if (selectedStore !== "all" && p.storeId !== selectedStore) return false;
      if (organicOnly && !p.organic) return false;
      if (dealsOnly && !p.discountBadge && !p.originalPrice) return false;
      if (p.price > maxPrice) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (
          !p.name.toLowerCase().includes(q) &&
          !p.description.toLowerCase().includes(q) &&
          !p.storeName.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "price-low") return a.price - b.price;
      if (sortBy === "price-high") return b.price - a.price;
      if (sortBy === "rating") return b.rating - a.rating;
      return 0;
    });

  const activeFiltersCount =
    (selectedCategory !== "all" ? 1 : 0) +
    (selectedStore !== "all" ? 1 : 0) +
    (organicOnly ? 1 : 0) +
    (dealsOnly ? 1 : 0) +
    (maxPrice < 50 ? 1 : 0);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {/* Top Bar */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>Marketplace &amp; Aisles</Text>
            <Text style={styles.subtitle}>
              Showing {filteredProducts.length} fresh organic items
            </Text>
          </View>
          <View style={styles.viewToggle}>
            <TouchableOpacity
              onPress={() => setViewMode("grid")}
              style={[styles.toggleBtn, viewMode === "grid" && styles.toggleBtnActive]}
            >
              <LayoutGrid
                size={16}
                color={viewMode === "grid" ? COLORS.slate[900] : COLORS.slate[400]}
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setViewMode("list")}
              style={[styles.toggleBtn, viewMode === "list" && styles.toggleBtnActive]}
            >
              <List
                size={16}
                color={viewMode === "list" ? COLORS.slate[900] : COLORS.slate[400]}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Search + Filter Button */}
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Search size={15} color={COLORS.slate[400]} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Filter by keyword..."
              placeholderTextColor={COLORS.slate[400]}
              style={styles.searchInput}
            />
            {searchQuery.length > 0 ? (
              <TouchableOpacity onPress={() => setSearchQuery("")}>
                <X size={14} color={COLORS.slate[400]} />
              </TouchableOpacity>
            ) : null}
          </View>

          <TouchableOpacity
            onPress={() => setFilterModalOpen(true)}
            style={[styles.filterBtn, activeFiltersCount > 0 && styles.filterBtnActive]}
          >
            <SlidersHorizontal
              size={15}
              color={activeFiltersCount > 0 ? COLORS.white : COLORS.slate[700]}
            />
            <Text
              style={[styles.filterBtnText, activeFiltersCount > 0 && styles.filterBtnTextActive]}
            >
              Filters{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ""}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Horizontal Department Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.deptScroll}
        >
          <TouchableOpacity
            onPress={() => setSelectedCategory("all")}
            style={[styles.deptChip, selectedCategory === "all" && styles.deptChipActive]}
          >
            <Text
              style={[styles.deptChipText, selectedCategory === "all" && styles.deptChipTextActive]}
            >
              All Departments
            </Text>
          </TouchableOpacity>
          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                onPress={() => setSelectedCategory(cat.id)}
                style={[styles.deptChip, active && styles.deptChipActive]}
              >
                <Text style={[styles.deptChipText, active && styles.deptChipTextActive]}>
                  {cat.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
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
        {/* Quick Toggles Row */}
        <View style={styles.quickBar}>
          <TouchableOpacity
            onPress={() => setOrganicOnly((v) => !v)}
            style={[styles.quickChip, organicOnly && styles.quickChipGreen]}
          >
            <Leaf size={13} color={organicOnly ? COLORS.white : COLORS.fresh[600]} />
            <Text style={[styles.quickChipText, organicOnly && styles.quickChipTextWhite]}>
              100% Organic
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setDealsOnly((v) => !v)}
            style={[styles.quickChip, dealsOnly && styles.quickChipRose]}
          >
            <Percent size={13} color={dealsOnly ? COLORS.white : COLORS.rose[600]} />
            <Text style={[styles.quickChipText, dealsOnly && styles.quickChipTextWhite]}>
              Flash Deals
            </Text>
          </TouchableOpacity>

          {activeFiltersCount > 0 ? (
            <TouchableOpacity onPress={resetFilters} style={styles.resetLink}>
              <Text style={styles.resetLinkText}>Reset</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {initialLoading ? (
          <ProductGridSkeleton count={6} />
        ) : filteredProducts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Search size={28} color={COLORS.slate[400]} />
            <Text style={styles.emptyTitle}>No items match your criteria</Text>
            <Text style={styles.emptySub}>
              Try loosening your filters or selecting All Departments to explore the full catalogue.
            </Text>
            <TouchableOpacity onPress={resetFilters} style={styles.resetBtn}>
              <Text style={styles.resetBtnText}>Reset All Filters</Text>
            </TouchableOpacity>
          </View>
        ) : viewMode === "grid" ? (
          <View style={styles.grid}>
            {filteredProducts.map((p, idx) => (
              <ScrollReveal
                key={p.id}
                variant={idx % 2 === 0 ? "left" : "right"}
                delay={idx % 2 === 1 ? 80 : 0}
                duration={560}
                distance={28}
                scaleFrom={0.94}
                triggerKey={`${selectedCategory}-${selectedStore}-${sortBy}-${organicOnly}-${dealsOnly}`}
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
        ) : (
          <View style={{ gap: 10 }}>
            {filteredProducts.map((p) => (
              <ScrollReveal
                key={p.id}
                delay={0}
                duration={580}
                distance={36}
                scaleFrom={0.95}
                triggerKey={`${selectedCategory}-${selectedStore}-${sortBy}`}
              >
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => navigation.navigate("ProductDetail", { productId: p.id })}
                  style={styles.listRow}
                >
                <Image source={{ uri: p.image }} style={styles.listImg} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.listStore}>{p.storeName}</Text>
                  <Text style={styles.listName} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={styles.listUnit}>
                    {p.unit} • {p.origin}
                  </Text>
                  <View style={styles.listPriceRow}>
                    <Text style={styles.listPrice}>{formatPrice(p.price)}</Text>
                    {p.originalPrice ? (
                      <Text style={styles.listOriginal}>{formatPrice(p.originalPrice)}</Text>
                    ) : null}
                  </View>
                </View>
                <TouchableOpacity
                  disabled={p.stock <= 0}
                  onPress={() =>
                    addItem({
                      id: p.id,
                      name: p.name,
                      price: p.price,
                      originalPrice: p.originalPrice,
                      unit: p.unit,
                      image: p.image,
                      storeId: p.storeId,
                      storeName: p.storeName,
                      stock: p.stock,
                      organic: p.organic,
                      quantity: 1,
                    })
                  }
                  style={[styles.listAddBtn, p.stock <= 0 && { opacity: 0.4 }]}
                >
                  <Plus size={15} color={COLORS.fresh[700]} />
                  <Text style={styles.listAddText}>Add</Text>
                </TouchableOpacity>
                </TouchableOpacity>
              </ScrollReveal>
            ))}
          </View>
        )}
      </ScrollView>
      </ScrollRevealProvider>

      {/* Filter & Sort Draggable Bottom Sheet */}
      <DraggableBottomSheet
        visible={filterModalOpen}
        onClose={() => setFilterModalOpen(false)}
      >
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Filter &amp; Sort Groceries</Text>
          <TouchableOpacity onPress={() => setFilterModalOpen(false)}>
            <X size={20} color={COLORS.slate[500]} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 440 }}>
          {/* Sort By */}
          <Text style={styles.sheetLabel}>SORT BY</Text>
          <View style={styles.optionGrid}>
            {[
              { id: "featured", label: "Featured Picks" },
              { id: "rating", label: "Highest Rated" },
              { id: "price-low", label: "Price: Low → High" },
              { id: "price-high", label: "Price: High → Low" },
            ].map((opt) => {
              const active = sortBy === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  onPress={() => setSortBy(opt.id as any)}
                  style={[styles.sheetChip, active && styles.sheetChipActive]}
                >
                  <Text style={[styles.sheetChipText, active && styles.sheetChipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Max Price */}
          <Text style={[styles.sheetLabel, { marginTop: 18 }]}>
            MAX PRICE: ${maxPrice.toFixed(2)}
          </Text>
          <View style={styles.optionGrid}>
            {[10, 20, 30, 50].map((val) => {
              const active = maxPrice === val;
              return (
                <TouchableOpacity
                  key={val}
                  onPress={() => setMaxPrice(val)}
                  style={[styles.sheetChip, active && styles.sheetChipActive]}
                >
                  <Text style={[styles.sheetChipText, active && styles.sheetChipTextActive]}>
                    Under ${val}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Vendor Store */}
          <Text style={[styles.sheetLabel, { marginTop: 18 }]}>VENDOR STORE</Text>
          <View style={{ gap: 6 }}>
            <TouchableOpacity
              onPress={() => setSelectedStore("all")}
              style={[styles.storeOpt, selectedStore === "all" && styles.storeOptActive]}
            >
              <Text style={styles.storeOptText}>All Stores ({stores.length})</Text>
              {selectedStore === "all" ? <Check size={15} color={COLORS.fresh[600]} /> : null}
            </TouchableOpacity>
            {stores.map((s) => {
              const active = selectedStore === s.id;
              return (
                <TouchableOpacity
                  key={s.id}
                  onPress={() => setSelectedStore(s.id)}
                  style={[styles.storeOpt, active && styles.storeOptActive]}
                >
                  <Text style={styles.storeOptText}>{s.name}</Text>
                  {active ? <Check size={15} color={COLORS.fresh[600]} /> : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        <View style={styles.sheetFooter}>
          <TouchableOpacity onPress={resetFilters} style={styles.sheetResetBtn}>
            <Text style={styles.sheetResetText}>Reset</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setFilterModalOpen(false)}
            style={styles.sheetApplyBtn}
          >
            <Text style={styles.sheetApplyText}>
              Show {filteredProducts.length} Items
            </Text>
          </TouchableOpacity>
        </View>
      </DraggableBottomSheet>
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
    paddingTop: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate[100],
    gap: 10,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontFamily: FONTS.extrabold,
    fontSize: 20,
    color: COLORS.slate[900],
    letterSpacing: -0.3,
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.slate[500],
  },
  viewToggle: {
    flexDirection: "row",
    backgroundColor: COLORS.slate[100],
    padding: 3,
    borderRadius: RADII.md,
  },
  toggleBtn: {
    padding: 7,
    borderRadius: 9,
  },
  toggleBtnActive: {
    backgroundColor: COLORS.white,
    ...SHADOWS.card,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: COLORS.slate[100],
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    height: 40,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.slate[900],
  },
  filterBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    backgroundColor: COLORS.white,
  },
  filterBtnActive: {
    backgroundColor: COLORS.fresh[600],
    borderColor: COLORS.fresh[600],
  },
  filterBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.slate[700],
  },
  filterBtnTextActive: {
    color: COLORS.white,
  },
  deptScroll: {
    gap: 7,
    paddingRight: 8,
  },
  deptChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.full,
    backgroundColor: COLORS.slate[100],
  },
  deptChipActive: {
    backgroundColor: COLORS.fresh[600],
  },
  deptChipText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.slate[600],
  },
  deptChipTextActive: {
    color: COLORS.white,
  },
  content: {
    flexGrow: 1,
    backgroundColor: COLORS.slate[50],
    padding: 16,
    paddingBottom: 32,
  },
  quickBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  quickChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADII.full,
  },
  quickChipGreen: {
    backgroundColor: COLORS.fresh[600],
    borderColor: COLORS.fresh[600],
  },
  quickChipRose: {
    backgroundColor: COLORS.rose[600],
    borderColor: COLORS.rose[600],
  },
  quickChipText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.slate[700],
  },
  quickChipTextWhite: {
    color: COLORS.white,
  },
  resetLink: {
    marginLeft: "auto",
  },
  resetLinkText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.fresh[600],
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    padding: 32,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.slate[900],
  },
  emptySub: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.slate[500],
    textAlign: "center",
  },
  resetBtn: {
    marginTop: 6,
    backgroundColor: COLORS.fresh[600],
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADII.md,
  },
  resetBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.white,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    padding: 12,
    ...SHADOWS.card,
  },
  listImg: {
    width: 68,
    height: 68,
    borderRadius: RADII.md,
    backgroundColor: COLORS.slate[100],
  },
  listStore: {
    fontFamily: FONTS.medium,
    fontSize: 10.5,
    color: COLORS.slate[500],
  },
  listName: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.slate[900],
  },
  listUnit: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.slate[400],
    marginTop: 2,
  },
  listPriceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
    marginTop: 4,
  },
  listPrice: {
    fontFamily: FONTS.extrabold,
    fontSize: 14.5,
    color: COLORS.fresh[600],
  },
  listOriginal: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.slate[400],
    textDecorationLine: "line-through",
  },
  listAddBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.fresh[50],
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.md,
  },
  listAddText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.fresh[700],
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
    paddingBottom: 28,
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
  sheetLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 10.5,
    color: COLORS.slate[500],
    letterSpacing: 0.7,
    marginBottom: 8,
  },
  optionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  sheetChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADII.md,
    backgroundColor: COLORS.slate[100],
  },
  sheetChipActive: {
    backgroundColor: COLORS.fresh[600],
  },
  sheetChipText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.slate[700],
  },
  sheetChipTextActive: {
    color: COLORS.white,
  },
  storeOpt: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
  },
  storeOptActive: {
    borderColor: COLORS.fresh[600],
    backgroundColor: COLORS.fresh[50],
  },
  storeOptText: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.slate[800],
  },
  sheetFooter: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
  },
  sheetResetBtn: {
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: RADII.md,
    backgroundColor: COLORS.slate[100],
    alignItems: "center",
    justifyContent: "center",
  },
  sheetResetText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.slate[700],
  },
  sheetApplyBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: RADII.md,
    backgroundColor: COLORS.fresh[600],
    alignItems: "center",
    justifyContent: "center",
    ...SHADOWS.fresh,
  },
  sheetApplyText: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.white,
  },
});
