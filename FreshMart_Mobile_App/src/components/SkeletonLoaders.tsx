import React, { useEffect, useRef } from "react";
import {
  View,
  Text,
  Animated,
  ActivityIndicator,
  StyleSheet,
  Dimensions,
} from "react-native";
import { COLORS, FONTS, RADII } from "../theme/theme";

const SCREEN_WIDTH = Dimensions.get("window").width;
const GRID_CARD_WIDTH = (SCREEN_WIDTH - 42) / 2;

function usePulseAnimation() {
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.95,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 650,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return pulse;
}

export function SectionLoadingPill({ label = "Loading fresh items..." }: { label?: string }) {
  return (
    <View style={styles.pillRow}>
      <ActivityIndicator size="small" color={COLORS.fresh[600]} />
      <Text style={styles.pillText}>{label}</Text>
    </View>
  );
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  const pulse = usePulseAnimation();

  return (
    <View style={{ gap: 12 }}>
      <SectionLoadingPill label="Fetching fresh farm groceries..." />
      <View style={styles.grid}>
        {Array.from({ length: count }).map((_, idx) => (
          <Animated.View
            key={idx}
            style={[styles.prodCard, { width: GRID_CARD_WIDTH, opacity: pulse }]}
          >
            <View style={styles.prodImgStub} />
            <View style={styles.lineShort} />
            <View style={styles.lineMed} />
            <View style={styles.prodFooterStub}>
              <View style={styles.priceStub} />
              <View style={styles.btnStub} />
            </View>
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

export function StoreHorizontalSkeleton({ count = 2 }: { count?: number }) {
  const pulse = usePulseAnimation();

  return (
    <View style={{ gap: 10 }}>
      <SectionLoadingPill label="Loading verified local stores..." />
      <View style={styles.horizRow}>
        {Array.from({ length: count }).map((_, idx) => (
          <Animated.View key={idx} style={[styles.horizStoreCard, { opacity: pulse }]}>
            <View style={styles.horizBannerStub} />
            <View style={{ padding: 12, gap: 8 }}>
              <View style={styles.lineMed} />
              <View style={styles.lineLong} />
            </View>
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

export function StoreListSkeleton({ count = 3 }: { count?: number }) {
  const pulse = usePulseAnimation();

  return (
    <View style={{ gap: 14 }}>
      <SectionLoadingPill label="Loading partner farms & stores..." />
      {Array.from({ length: count }).map((_, idx) => (
        <Animated.View key={idx} style={[styles.fullStoreCard, { opacity: pulse }]}>
          <View style={styles.fullBannerStub} />
          <View style={{ padding: 16, gap: 8 }}>
            <View style={styles.lineMed} />
            <View style={styles.lineShort} />
            <View style={styles.lineLong} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pillRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    backgroundColor: COLORS.fresh[50],
    borderWidth: 1,
    borderColor: COLORS.fresh[200],
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.full,
  },
  pillText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.fresh[700],
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  prodCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    padding: 10,
    gap: 8,
  },
  prodImgStub: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: RADII.md,
    backgroundColor: COLORS.slate[200],
  },
  lineShort: {
    width: "48%",
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.slate[200],
  },
  lineMed: {
    width: "82%",
    height: 13,
    borderRadius: 6,
    backgroundColor: COLORS.slate[200],
  },
  lineLong: {
    width: "94%",
    height: 11,
    borderRadius: 5,
    backgroundColor: COLORS.slate[100],
  },
  prodFooterStub: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
  },
  priceStub: {
    width: 48,
    height: 16,
    borderRadius: 6,
    backgroundColor: COLORS.slate[200],
  },
  btnStub: {
    width: 56,
    height: 26,
    borderRadius: RADII.full,
    backgroundColor: COLORS.fresh[100],
  },
  horizRow: {
    flexDirection: "row",
    gap: 12,
  },
  horizStoreCard: {
    width: 248,
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    overflow: "hidden",
  },
  horizBannerStub: {
    height: 104,
    backgroundColor: COLORS.slate[200],
  },
  fullStoreCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    overflow: "hidden",
  },
  fullBannerStub: {
    height: 136,
    backgroundColor: COLORS.slate[200],
  },
});
