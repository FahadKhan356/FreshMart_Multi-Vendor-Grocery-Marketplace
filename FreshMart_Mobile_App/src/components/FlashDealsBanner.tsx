import React, { useEffect, useState } from "react";
import { View, Text, Image, TouchableOpacity, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { Clock, Zap, ShoppingBasket, Check } from "lucide-react-native";
import { Product } from "../types";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";
import { formatPrice } from "../utils/format";
import { useCartStore } from "../store/cartStore";

interface FlashDealsBannerProps {
  deals: Product[];
  onPressProduct: (productId: string) => void;
}

export function FlashDealsBanner({ deals, onPressProduct }: FlashDealsBannerProps) {
  const [timeLeft, setTimeLeft] = useState({ hours: 4, minutes: 22, seconds: 18 });
  const [addedId, setAddedId] = useState<string | null>(null);
  const addItem = useCartStore((s) => s.addItem);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0) return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
        if (prev.hours > 0) return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        return prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleQuickAdd = (p: Product) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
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
    });
    setAddedId(p.id);
    setTimeout(() => setAddedId(null), 1100);
  };

  if (!deals || deals.length === 0) return null;

  return (
    <LinearGradient
      colors={[COLORS.amber[600], COLORS.amber[500], COLORS.amber[600]]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
      <View style={styles.badge}>
        <Zap size={12} color={COLORS.amber[200]} />
        <Text style={styles.badgeText}>TODAY&apos;S FRESH HARVEST MEGA DROP</Text>
      </View>

      <Text style={styles.heading}>Limited-Time Flash Deals</Text>
      <Text style={styles.subtext}>
        Hand-picked surplus organic fruits and cold-pressed pantry essentials up to 50% off.
      </Text>

      <View style={styles.timerBox}>
        <Clock size={14} color={COLORS.amber[200]} />
        <Text style={styles.timerLabel}>ENDS IN:</Text>
        <View style={styles.timerDigits}>
          <View style={styles.digitPill}>
            <Text style={styles.digitText}>{String(timeLeft.hours).padStart(2, "0")}</Text>
          </View>
          <Text style={styles.colon}>:</Text>
          <View style={styles.digitPill}>
            <Text style={styles.digitText}>{String(timeLeft.minutes).padStart(2, "0")}</Text>
          </View>
          <Text style={styles.colon}>:</Text>
          <View style={styles.digitPill}>
            <Text style={styles.digitText}>{String(timeLeft.seconds).padStart(2, "0")}</Text>
          </View>
        </View>
      </View>

      <View style={styles.dealsList}>
        {deals.slice(0, 2).map((deal) => (
          <TouchableOpacity
            key={deal.id}
            activeOpacity={0.92}
            onPress={() => onPressProduct(deal.id)}
            style={styles.dealCard}
          >
            <Image source={{ uri: deal.image }} style={styles.dealImage} />
            <View style={styles.dealInfo}>
              <View style={styles.dealTag}>
                <Text style={styles.dealTagText}>{deal.discountBadge || "FLASH DEAL"}</Text>
              </View>
              <Text style={styles.dealName} numberOfLines={1}>
                {deal.name}
              </Text>
              <Text style={styles.dealMeta} numberOfLines={1}>
                {deal.unit} • {deal.storeName}
              </Text>
              <View style={styles.priceRow}>
                <Text style={styles.dealPrice}>{formatPrice(deal.price)}</Text>
                {deal.originalPrice ? (
                  <Text style={styles.dealOriginal}>{formatPrice(deal.originalPrice)}</Text>
                ) : null}
              </View>
            </View>
            <TouchableOpacity
              onPress={() => handleQuickAdd(deal)}
              activeOpacity={0.85}
              style={styles.quickAddBtn}
            >
              {addedId === deal.id ? (
                <Check size={17} color={COLORS.white} />
              ) : (
                <ShoppingBasket size={17} color={COLORS.white} />
              )}
            </TouchableOpacity>
          </TouchableOpacity>
        ))}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: RADII.xxl,
    padding: 18,
    marginTop: 22,
    ...SHADOWS.card,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    backgroundColor: "rgba(0,0,0,0.2)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.full,
    marginBottom: 8,
  },
  badgeText: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.amber[100],
    letterSpacing: 0.6,
  },
  heading: {
    fontFamily: FONTS.extrabold,
    fontSize: 21,
    color: COLORS.white,
    letterSpacing: -0.4,
  },
  subtext: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.amber[100],
    marginTop: 4,
    lineHeight: 17,
  },
  timerBox: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    backgroundColor: "rgba(0,0,0,0.25)",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.lg,
    marginTop: 12,
    marginBottom: 14,
  },
  timerLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.amber[200],
    letterSpacing: 0.7,
  },
  timerDigits: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  digitPill: {
    backgroundColor: "rgba(0,0,0,0.3)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  digitText: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.white,
  },
  colon: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.white,
  },
  dealsList: {
    gap: 10,
  },
  dealCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  dealImage: {
    width: 64,
    height: 64,
    borderRadius: RADII.md,
    backgroundColor: COLORS.slate[100],
  },
  dealInfo: {
    flex: 1,
  },
  dealTag: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.rose[100],
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  dealTagText: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    color: COLORS.rose[700],
    textTransform: "uppercase",
  },
  dealName: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.slate[900],
    marginTop: 3,
  },
  dealMeta: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.slate[500],
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
    marginTop: 3,
  },
  dealPrice: {
    fontFamily: FONTS.extrabold,
    fontSize: 14.5,
    color: COLORS.fresh[600],
  },
  dealOriginal: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.slate[400],
    textDecorationLine: "line-through",
  },
  quickAddBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.fresh[600],
    alignItems: "center",
    justifyContent: "center",
    ...SHADOWS.fresh,
  },
});
