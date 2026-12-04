import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  ArrowLeft,
  Search,
  X,
  Store as StoreIcon,
  ArrowRight,
  Sparkles,
} from "lucide-react-native";
import { Product, RootStackParamList, Store } from "../types";
import { COLORS, FONTS, RADII } from "../theme/theme";
import { getLiveStores, searchCatalogLive } from "../lib/dataService";
import { formatPrice } from "../utils/format";

type Props = NativeStackScreenProps<RootStackParamList, "Search">;

const QUICK_TAGS = ["Organic Apples", "Avocados", "Sourdough", "Whole Milk", "Pasture Eggs"];

export function SearchScreen({ navigation, route }: Props) {
  const [query, setQuery] = useState(route.params?.initialQuery || "");
  const [selectedStoreId, setSelectedStoreId] = useState<string>("all");
  const [storesList, setStoresList] = useState<Store[]>([]);
  const [results, setResults] = useState<{ products: Product[]; stores: Store[] }>({
    products: [],
    stores: [],
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getLiveStores().then(setStoresList);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults({ products: [], stores: [] });
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchCatalogLive(q, selectedStoreId);
        setResults(res);
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query, selectedStoreId]);

  const handleViewAllInCatalog = () => {
    (navigation as any).navigate("MainTabs", {
      screen: "CatalogTab",
      params: {
        query: query.trim(),
        store: selectedStoreId !== "all" ? selectedStoreId : undefined,
      },
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {/* Top Search Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <ArrowLeft size={20} color={COLORS.slate[800]} />
        </TouchableOpacity>

        <View style={styles.inputBox}>
          <Search size={16} color={COLORS.slate[400]} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search fresh produce, dairy, bakeries..."
            placeholderTextColor={COLORS.slate[400]}
            autoFocus
            returnKeyType="search"
            onSubmitEditing={handleViewAllInCatalog}
            style={styles.input}
          />
          {query.length > 0 ? (
            <TouchableOpacity onPress={() => setQuery("")}>
              <X size={16} color={COLORS.slate[400]} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Store Filter Chips */}
      <View style={styles.storeChipsWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.storeChips}
        >
          <TouchableOpacity
            onPress={() => setSelectedStoreId("all")}
            style={[styles.chip, selectedStoreId === "all" && styles.chipActive]}
          >
            <Text style={[styles.chipText, selectedStoreId === "all" && styles.chipTextActive]}>
              All Stores
            </Text>
          </TouchableOpacity>
          {storesList.map((s) => {
            const active = selectedStoreId === s.id;
            return (
              <TouchableOpacity
                key={s.id}
                onPress={() => setSelectedStoreId(s.id)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {s.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {!query.trim() ? (
          <View style={styles.popularSection}>
            <View style={styles.sectionLabelRow}>
              <Sparkles size={14} color={COLORS.fresh[600]} />
              <Text style={styles.sectionLabel}>POPULAR ORGANIC SEARCHES</Text>
            </View>
            <View style={styles.tagGrid}>
              {QUICK_TAGS.map((tag) => (
                <TouchableOpacity
                  key={tag}
                  onPress={() => setQuery(tag)}
                  style={styles.quickTag}
                >
                  <Text style={styles.quickTagText}>{tag}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="small" color={COLORS.fresh[600]} />
            <Text style={styles.centerText}>Searching FreshMart catalog...</Text>
          </View>
        ) : results.products.length === 0 && results.stores.length === 0 ? (
          <View style={styles.centerBox}>
            <Text style={styles.emptyTitle}>No results for &ldquo;{query}&rdquo;</Text>
            <Text style={styles.centerText}>
              Try searching for apples, milk, avocados, eggs, or sourdough.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 20 }}>
            {results.stores.length > 0 ? (
              <View style={{ gap: 8 }}>
                <Text style={styles.sectionLabel}>MATCHING STORES</Text>
                {results.stores.map((store) => (
                  <TouchableOpacity
                    key={store.id}
                    onPress={() => navigation.navigate("StoreDetail", { slug: store.slug })}
                    style={styles.storeRow}
                  >
                    <View style={styles.storeIconWrap}>
                      <StoreIcon size={18} color={COLORS.fresh[600]} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>{store.name}</Text>
                      <Text style={styles.rowSub}>
                        {store.deliveryTime} • ${store.deliveryFee.toFixed(2)} delivery
                      </Text>
                    </View>
                    <ArrowRight size={16} color={COLORS.slate[400]} />
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            {results.products.length > 0 ? (
              <View style={{ gap: 8 }}>
                <Text style={styles.sectionLabel}>MATCHING GROCERIES</Text>
                {results.products.map((prod) => (
                  <TouchableOpacity
                    key={prod.id}
                    onPress={() => navigation.navigate("ProductDetail", { productId: prod.id })}
                    style={styles.prodRow}
                  >
                    <Image source={{ uri: prod.image }} style={styles.prodImg} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {prod.name}
                      </Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {prod.storeName} • {prod.unit}
                      </Text>
                    </View>
                    <Text style={styles.prodPrice}>{formatPrice(prod.price)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            <TouchableOpacity onPress={handleViewAllInCatalog} style={styles.viewAllBtn}>
              <Text style={styles.viewAllText}>
                View all results for &ldquo;{query.trim()}&rdquo;
              </Text>
              <ArrowRight size={15} color={COLORS.fresh[700]} />
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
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
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate[100],
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.slate[100],
  },
  inputBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.slate[100],
    borderRadius: RADII.full,
    paddingHorizontal: 14,
    height: 42,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 13.5,
    color: COLORS.slate[900],
  },
  storeChipsWrap: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate[100],
    paddingVertical: 10,
  },
  storeChips: {
    paddingHorizontal: 14,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.full,
    backgroundColor: COLORS.slate[100],
  },
  chipActive: {
    backgroundColor: COLORS.fresh[600],
  },
  chipText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.slate[600],
  },
  chipTextActive: {
    color: COLORS.white,
  },
  content: {
    flexGrow: 1,
    backgroundColor: COLORS.slate[50],
    padding: 16,
  },
  popularSection: {
    gap: 12,
  },
  sectionLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  sectionLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 10.5,
    color: COLORS.slate[500],
    letterSpacing: 0.8,
  },
  tagGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  quickTag: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.full,
  },
  quickTagText: {
    fontFamily: FONTS.semibold,
    fontSize: 12.5,
    color: COLORS.slate[700],
  },
  centerBox: {
    paddingVertical: 48,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.slate[900],
  },
  centerText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.slate[500],
    textAlign: "center",
  },
  storeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    borderRadius: RADII.lg,
    padding: 12,
  },
  storeIconWrap: {
    width: 40,
    height: 40,
    borderRadius: RADII.md,
    backgroundColor: COLORS.fresh[50],
    alignItems: "center",
    justifyContent: "center",
  },
  prodRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    borderRadius: RADII.lg,
    padding: 10,
  },
  prodImg: {
    width: 48,
    height: 48,
    borderRadius: RADII.md,
    backgroundColor: COLORS.slate[100],
  },
  rowTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.slate[900],
  },
  rowSub: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.slate[500],
    marginTop: 2,
  },
  prodPrice: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.fresh[700],
  },
  viewAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.fresh[50],
    borderWidth: 1,
    borderColor: COLORS.fresh[200],
    borderRadius: RADII.md,
    paddingVertical: 13,
  },
  viewAllText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.fresh[700],
  },
});
