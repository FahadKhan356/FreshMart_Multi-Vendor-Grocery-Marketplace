import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  subtitle?: string;
}

export function BrandLogo({ size = "md", subtitle = "ORGANIC DIRECT" }: BrandLogoProps) {
  const boxSize = size === "lg" ? 48 : size === "sm" ? 34 : 40;
  const emojiSize = size === "lg" ? 24 : size === "sm" ? 17 : 20;
  const titleSize = size === "lg" ? 24 : size === "sm" ? 17 : 20;

  return (
    <View style={styles.row}>
      <View
        style={[
          styles.iconBox,
          {
            width: boxSize,
            height: boxSize,
            borderRadius: size === "lg" ? RADII.lg : RADII.md,
          },
        ]}
      >
        <Text style={{ fontSize: emojiSize }}>🥬</Text>
      </View>
      <View>
        <Text style={[styles.title, { fontSize: titleSize }]}>FreshMart</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  iconBox: {
    backgroundColor: COLORS.fresh[600],
    alignItems: "center",
    justifyContent: "center",
    ...SHADOWS.fresh,
  },
  title: {
    fontFamily: FONTS.extrabold,
    color: COLORS.fresh[900],
    letterSpacing: -0.5,
    lineHeight: 24,
  },
  subtitle: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    letterSpacing: 1.1,
    color: COLORS.fresh[600],
    textTransform: "uppercase",
    marginTop: 1,
  },
});
