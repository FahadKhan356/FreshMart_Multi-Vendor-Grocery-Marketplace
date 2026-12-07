import React, { useEffect, useRef } from "react";
import {
  View,
  Text,
  Animated,
  Easing,
  ActivityIndicator,
  StyleSheet,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { COLORS, FONTS, RADII } from "../theme/theme";

const SCREEN_WIDTH = Dimensions.get("window").width;
const GRID_CARD_WIDTH = (SCREEN_WIDTH - 42) / 2;

function ShimmerBar({ style }: { style: any }) {
  const translateX = useRef(new Animated.Value(-160)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(translateX, {
        toValue: 260,
        duration: 1150,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [translateX]);

  return (
    <View style={[style, { overflow: "hidden", backgroundColor: COLORS.slate[200] }]}>
      <Animated.View
        style={[
          StyleSheet.absoluteFillObject,
          { width: 140, transform: [{ translateX }] },
        ]}
      >
        <LinearGradient
          colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.65)", "rgba(255,255,255,0)"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFillObject}
        />
      </Animated.View>
    </View>
  );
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
  return (
    <View style={{ gap: 12 }}>
      <SectionLoadingPill label="Fetching fresh farm groceries..." />
      <View style={styles.grid}>
        {Array.from({ length: count }).map((_, idx) => (
          <View key={idx} style={[styles.prodCard, { width: GRID_CARD_WIDTH }]}>
            <ShimmerBar style={styles.prodImgStub} />
            <ShimmerBar style={styles.lineShort} />
            <ShimmerBar style={styles.lineMed} />
            <View style={styles.prodFooterStub}>
              <ShimmerBar style={styles.priceStub} />
              <ShimmerBar style={styles.btnStub} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function StoreHorizontalSkeleton({ count = 2 }: { count?: number }) {
  return (
    <View style={{ gap: 10 }}>
      <SectionLoadingPill label="Loading verified local stores..." />
      <View style={styles.horizRow}>
        {Array.from({ length: count }).map((_, idx) => (
          <View key={idx} style={styles.horizStoreCard}>
            <ShimmerBar style={styles.horizBannerStub} />
            <View style={{ padding: 12, gap: 8 }}>
              <ShimmerBar style={styles.lineMed} />
              <ShimmerBar style={styles.lineLong} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function StoreListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <View style={{ gap: 14 }}>
      <SectionLoadingPill label="Loading partner farms & stores..." />
      {Array.from({ length: count }).map((_, idx) => (
        <View key={idx} style={styles.fullStoreCard}>
          <ShimmerBar style={styles.fullBannerStub} />
          <View style={{ padding: 16, gap: 8 }}>
            <ShimmerBar style={styles.lineMed} />
            <ShimmerBar style={styles.lineShort} />
            <ShimmerBar style={styles.lineLong} />
          </View>
        </View>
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
  },
  lineShort: {
    width: "48%",
    height: 10,
    borderRadius: 5,
  },
  lineMed: {
    width: "82%",
    height: 13,
    borderRadius: 6,
  },
  lineLong: {
    width: "94%",
    height: 11,
    borderRadius: 5,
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
  },
  btnStub: {
    width: 56,
    height: 26,
    borderRadius: RADII.full,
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
  },
});
