import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Animated,
} from "react-native";
import * as Haptics from "expo-haptics";
import { Heart, Leaf, Minus, Plus, Star, Check } from "lucide-react-native";
import { Product } from "../types";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";
import { formatPrice } from "../utils/format";
import { useCartStore } from "../store/cartStore";
import { useAuthStore } from "../store/authStore";
import { toggleWishlistMobile } from "../lib/dataService";
import { ScalePressable } from "./ScalePressable";

interface ProductCardProps {
  product: Product;
  initialWishlisted?: boolean;
  onPress: () => void;
  onWishlistChange?: (productId: string, wishlisted: boolean) => void;
  width?: number;
}

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80";

export function ProductCard({
  product,
  initialWishlisted = false,
  onPress,
  onWishlistChange,
  width,
}: ProductCardProps) {
  const [wishlisted, setWishlisted] = useState(initialWishlisted);
  const [justAdded, setJustAdded] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const heartScale = useRef(new Animated.Value(1)).current;
  const addBtnScale = useRef(new Animated.Value(1)).current;
  const imgOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    setImgLoaded(false);
    setImgFailed(false);
    imgOpacity.setValue(0);
    const timer = setTimeout(() => {
      setImgLoaded(true);
      Animated.timing(imgOpacity, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }).start();
    }, 2000);
    return () => clearTimeout(timer);
  }, [product.image, imgOpacity]);

  const handleImageReady = () => {
    setImgLoaded(true);
    Animated.timing(imgOpacity, {
      toValue: 1,
      duration: 260,
      useNativeDriver: true,
    }).start();
  };

  const bounceHeart = () => {
    Animated.sequence([
      Animated.spring(heartScale, {
        toValue: 1.38,
        speed: 45,
        bounciness: 14,
        useNativeDriver: true,
      }),
      Animated.spring(heartScale, {
        toValue: 1,
        speed: 28,
        bounciness: 8,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const bounceAdd = () => {
    Animated.sequence([
      Animated.spring(addBtnScale, {
        toValue: 0.86,
        speed: 50,
        bounciness: 0,
        useNativeDriver: true,
      }),
      Animated.spring(addBtnScale, {
        toValue: 1,
        speed: 24,
        bounciness: 12,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const items = useCartStore((s) => s.items);
  const addItem = useCartStore((s) => s.addItem);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const user = useAuthStore((s) => s.user);

  useEffect(() => {
    setWishlisted(initialWishlisted);
  }, [initialWishlisted]);

  const cartItem = items.find((i) => i.id === product.id);
  const qty = cartItem ? cartItem.quantity : 0;
  const outOfStock = product.stock <= 0;

  const handleAdd = () => {
    if (outOfStock) return;
    bounceAdd();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    addItem({
      id: product.id,
      name: product.name,
      price: product.price,
      originalPrice: product.originalPrice,
      unit: product.unit,
      image: product.image,
      storeId: product.storeId,
      storeName: product.storeName,
      stock: product.stock,
      organic: product.organic,
      quantity: 1,
    });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 900);
  };

  const handleToggleWishlist = async () => {
    if (!user?.id) return;
    bounceHeart();
    Haptics.selectionAsync().catch(() => {});
    const next = !wishlisted;
    setWishlisted(next);
    const res = await toggleWishlistMobile(user.id, product.id);
    if (res.success && typeof res.wishlisted === "boolean") {
      setWishlisted(res.wishlisted);
      onWishlistChange?.(product.id, res.wishlisted);
    } else {
      setWishlisted(!next);
    }
  };

  return (
    <ScalePressable
      scaleTo={0.965}
      onPress={onPress}
      style={[styles.card, width ? { width } : styles.flexCard]}
    >
      <View>
        <View style={styles.imageContainer}>
          {!imgLoaded ? (
            <View style={styles.imgLoader} pointerEvents="none">
              <ActivityIndicator size="small" color={COLORS.fresh[600]} />
            </View>
          ) : null}
          <Animated.Image
            source={{ uri: imgFailed || !product.image ? FALLBACK_IMAGE : product.image }}
            style={[styles.image, { opacity: imgOpacity }]}
            resizeMode="cover"
            onLoad={handleImageReady}
            onLoadEnd={handleImageReady}
            onError={() => {
              setImgFailed(true);
              handleImageReady();
            }}
          />

          <View style={styles.topLeftBadges}>
            {product.discountBadge ? (
              <View style={styles.discountBadge}>
                <Text style={styles.discountText}>{product.discountBadge}</Text>
              </View>
            ) : null}
            {product.organic ? (
              <View style={styles.organicBadge}>
                <Leaf size={10} color={COLORS.white} />
                <Text style={styles.organicText}>Organic</Text>
              </View>
            ) : null}
          </View>

          <TouchableOpacity
            onPress={handleToggleWishlist}
            activeOpacity={0.8}
            style={[styles.heartBtn, wishlisted && styles.heartBtnActive]}
          >
            <Animated.View style={{ transform: [{ scale: heartScale }] }}>
              <Heart
                size={15}
                color={wishlisted ? COLORS.rose[500] : COLORS.slate[500]}
                fill={wishlisted ? COLORS.rose[500] : "transparent"}
              />
            </Animated.View>
          </TouchableOpacity>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.storeName} numberOfLines={1}>
            {product.storeName}
          </Text>
          <View style={styles.ratingRow}>
            <Star size={11} color={COLORS.amber[500]} fill={COLORS.amber[400]} />
            <Text style={styles.ratingText}>{product.rating.toFixed(1)}</Text>
          </View>
        </View>

        <Text style={styles.title} numberOfLines={2}>
          {product.name}
        </Text>
        <Text style={styles.unit}>{product.unit}</Text>
      </View>

      <View style={styles.footer}>
        <View>
          <Text style={styles.price}>{formatPrice(product.price)}</Text>
          {product.originalPrice ? (
            <Text style={styles.originalPrice}>{formatPrice(product.originalPrice)}</Text>
          ) : null}
        </View>

        {outOfStock ? (
          <View style={styles.outOfStockPill}>
            <Text style={styles.outOfStockText}>Sold Out</Text>
          </View>
        ) : qty === 0 ? (
          <Animated.View style={{ transform: [{ scale: addBtnScale }] }}>
            <TouchableOpacity
              onPress={handleAdd}
              activeOpacity={0.85}
              style={[styles.addBtn, justAdded && styles.addBtnAdded]}
            >
              {justAdded ? (
                <>
                  <Check size={13} color={COLORS.white} />
                  <Text style={styles.addBtnTextAdded}>Added</Text>
                </>
              ) : (
                <>
                  <Plus size={13} color={COLORS.fresh[700]} />
                  <Text style={styles.addBtnText}>Add</Text>
                </>
              )}
            </TouchableOpacity>
          </Animated.View>
        ) : (
          <Animated.View style={[styles.stepper, { transform: [{ scale: addBtnScale }] }]}>
            <TouchableOpacity
              onPress={() => {
                bounceAdd();
                Haptics.selectionAsync().catch(() => {});
                updateQuantity(product.id, qty - 1);
              }}
              style={styles.stepBtn}
            >
              <Minus size={12} color={COLORS.white} />
            </TouchableOpacity>
            <Text style={styles.stepQty}>{qty}</Text>
            <TouchableOpacity
              onPress={() => {
                bounceAdd();
                Haptics.selectionAsync().catch(() => {});
                updateQuantity(product.id, qty + 1);
              }}
              style={styles.stepBtn}
            >
              <Plus size={12} color={COLORS.white} />
            </TouchableOpacity>
          </Animated.View>
        )}
      </View>
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    padding: 10,
    justifyContent: "space-between",
    ...SHADOWS.card,
  },
  flexCard: {
    flex: 1,
  },
  imageContainer: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: RADII.md,
    backgroundColor: COLORS.slate[100],
    overflow: "hidden",
    marginBottom: 8,
    position: "relative",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  imgLoader: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.slate[100],
    alignItems: "center",
    justifyContent: "center",
  },
  topLeftBadges: {
    position: "absolute",
    top: 6,
    left: 6,
    gap: 4,
    alignItems: "flex-start",
  },
  discountBadge: {
    backgroundColor: COLORS.harvest[500],
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  discountText: {
    fontFamily: FONTS.extrabold,
    fontSize: 9,
    color: COLORS.white,
    textTransform: "uppercase",
  },
  organicBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "rgba(22, 163, 74, 0.92)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  organicText: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    color: COLORS.white,
  },
  heartBtn: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  heartBtnActive: {
    backgroundColor: COLORS.rose[50],
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
    marginBottom: 2,
  },
  storeName: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 10.5,
    color: COLORS.slate[500],
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  ratingText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.amber[600],
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.slate[900],
    lineHeight: 17,
  },
  unit: {
    fontFamily: FONTS.regular,
    fontSize: 10.5,
    color: COLORS.slate[400],
    marginTop: 2,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
  },
  price: {
    fontFamily: FONTS.extrabold,
    fontSize: 14.5,
    color: COLORS.slate[900],
  },
  originalPrice: {
    fontFamily: FONTS.regular,
    fontSize: 10.5,
    color: COLORS.slate[400],
    textDecorationLine: "line-through",
  },
  outOfStockPill: {
    backgroundColor: COLORS.slate[100],
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: RADII.full,
  },
  outOfStockText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.slate[400],
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: COLORS.fresh[50],
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.full,
  },
  addBtnAdded: {
    backgroundColor: COLORS.fresh[600],
  },
  addBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.fresh[700],
  },
  addBtnTextAdded: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.white,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.fresh[600],
    borderRadius: RADII.full,
    paddingHorizontal: 3,
    paddingVertical: 2,
  },
  stepBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  stepQty: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.white,
    paddingHorizontal: 6,
  },
});
