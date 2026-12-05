import React, { useEffect, useRef } from "react";
import { View, Text, Animated, Easing, StyleSheet, Dimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Path, Circle } from "react-native-svg";
import { COLORS, FONTS, RADII } from "../theme/theme";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

interface SplashScreenProps {
  onFadeStart?: () => void;
  onFinish: () => void;
}

export function SplashScreen({ onFadeStart, onFinish }: SplashScreenProps) {
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.65)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const ringScale = useRef(new Animated.Value(0.85)).current;
  const ringOpacity = useRef(new Animated.Value(0.5)).current;
  const textTranslateY = useRef(new Animated.Value(20)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const pillsOpacity = useRef(new Animated.Value(0)).current;
  const progressWidth = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // 1. Breathing halo ring loop
    const ringLoop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(ringScale, {
            toValue: 1.28,
            duration: 1200,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(ringScale, {
            toValue: 0.9,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(ringOpacity, {
            toValue: 0.12,
            duration: 1200,
            useNativeDriver: true,
          }),
          Animated.timing(ringOpacity, {
            toValue: 0.45,
            duration: 1200,
            useNativeDriver: true,
          }),
        ]),
      ])
    );
    ringLoop.start();

    // 2. Staggered VIP entrance sequence
    Animated.sequence([
      Animated.parallel([
        Animated.spring(logoScale, {
          toValue: 1,
          damping: 12,
          stiffness: 150,
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 420,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 380,
          useNativeDriver: true,
        }),
        Animated.timing(textTranslateY, {
          toValue: 0,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(pillsOpacity, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }),
    ]).start();

    // 3. Smooth loading bar
    Animated.timing(progressWidth, {
      toValue: 1,
      duration: 2150,
      easing: Easing.bezier(0.25, 0.8, 0.25, 1),
      useNativeDriver: false,
    }).start();

    // 4. Graceful fade out into the app
    const finishTimer = setTimeout(() => {
      onFadeStart?.();
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 380,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start(() => {
        ringLoop.stop();
        onFinish();
      });
    }, 2250);

    return () => {
      clearTimeout(finishTimer);
      ringLoop.stop();
    };
  }, [
    containerOpacity,
    logoOpacity,
    logoScale,
    onFinish,
    pillsOpacity,
    progressWidth,
    ringOpacity,
    ringScale,
    textOpacity,
    textTranslateY,
  ]);

  const barInterpolated = progressWidth.interpolate({
    inputRange: [0, 1],
    outputRange: [0, SCREEN_WIDTH - 96],
  });

  return (
    <Animated.View style={[styles.root, { opacity: containerOpacity }]}>
      <LinearGradient
        colors={[COLORS.fresh[950], COLORS.emerald[900], COLORS.fresh[900]]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFillObject}
      />

      {/* Ambient Luxury Glows */}
      <View style={styles.topGlow} />
      <View style={styles.bottomGlow} />

      {/* Center Brand Emblem & Wordmark */}
      <View style={styles.center}>
        <View style={styles.emblemStage}>
          <Animated.View
            style={[
              styles.haloRing,
              { transform: [{ scale: ringScale }], opacity: ringOpacity },
            ]}
          />
          <Animated.View
            style={[
              styles.logoBox,
              { transform: [{ scale: logoScale }], opacity: logoOpacity },
            ]}
          >
            <LinearGradient
              colors={[COLORS.fresh[500], COLORS.fresh[600], COLORS.fresh[700]]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.logoGradient}
            >
              {/* Custom Crisp Organic Leaf & Harvest Mark */}
              <Svg width={54} height={54} viewBox="0 0 64 64" fill="none">
                <Path
                  d="M16 42C16 24 30 14 49 14C49 33 39 48 21 48C18 48 16 45.5 16 42Z"
                  fill="#ffffff"
                />
                <Path
                  d="M18 46C24 38 33 30 43 22"
                  stroke="#16a34a"
                  strokeWidth={3.6}
                  strokeLinecap="round"
                />
                <Path
                  d="M27 36C27 30 29 26 33 23"
                  stroke="#16a34a"
                  strokeWidth={2.6}
                  strokeLinecap="round"
                />
                <Circle cx="46" cy="45" r="5" fill="#fbbf24" />
              </Svg>
            </LinearGradient>
          </Animated.View>
        </View>

        <Animated.View
          style={[
            styles.brandBlock,
            { opacity: textOpacity, transform: [{ translateY: textTranslateY }] },
          ]}
        >
          <Text style={styles.brandName}>FreshMart</Text>
          <View style={styles.taglinePill}>
            <View style={styles.goldDot} />
            <Text style={styles.taglinePillText}>ORGANIC DIRECT</Text>
            <View style={styles.goldDot} />
          </View>
          <Text style={styles.subtitle}>
            Farm-Fresh Organic Groceries in 30 Mins
          </Text>
        </Animated.View>

        <Animated.View style={[styles.trustRow, { opacity: pillsOpacity }]}>
          <View style={styles.trustChip}>
            <Text style={styles.trustChipText}>⚡ Sub-4°C Cold Chain</Text>
          </View>
          <View style={styles.trustChip}>
            <Text style={styles.trustChipText}>🌿 100% Organic</Text>
          </View>
        </Animated.View>
      </View>

      {/* Bottom Luxury Progress Bar */}
      <View style={styles.footer}>
        <Text style={styles.loadingHint}>Preparing today&apos;s fresh harvest...</Text>
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressBarWrap, { width: barInterpolated }]}>
            <LinearGradient
              colors={[COLORS.fresh[400], COLORS.harvest[400]]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.progressBar}
            />
          </Animated.View>
        </View>
        <Text style={styles.versionText}>FreshMart Multi-Vendor Marketplace</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 999,
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 64,
    paddingHorizontal: 28,
    overflow: "hidden",
  },
  topGlow: {
    position: "absolute",
    top: -90,
    right: -80,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "rgba(34, 197, 94, 0.22)",
  },
  bottomGlow: {
    position: "absolute",
    bottom: -100,
    left: -80,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: "rgba(245, 158, 11, 0.16)",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
  },
  emblemStage: {
    width: 148,
    height: 148,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
  },
  haloRing: {
    position: "absolute",
    width: 136,
    height: 136,
    borderRadius: 44,
    borderWidth: 2,
    borderColor: COLORS.fresh[400],
    backgroundColor: "rgba(74, 222, 128, 0.12)",
  },
  logoBox: {
    width: 102,
    height: 102,
    borderRadius: 30,
    padding: 3,
    backgroundColor: "rgba(255, 255, 255, 0.24)",
    shadowColor: "#22c55e",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 16,
  },
  logoGradient: {
    flex: 1,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
  },
  brandBlock: {
    alignItems: "center",
    gap: 10,
  },
  brandName: {
    fontFamily: FONTS.extrabold,
    fontSize: 38,
    color: COLORS.white,
    letterSpacing: -1,
  },
  taglinePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(74, 222, 128, 0.35)",
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: RADII.full,
  },
  goldDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.harvest[400],
  },
  taglinePillText: {
    fontFamily: FONTS.extrabold,
    fontSize: 11,
    color: COLORS.fresh[300],
    letterSpacing: 2.2,
  },
  subtitle: {
    fontFamily: FONTS.medium,
    fontSize: 13.5,
    color: COLORS.slate[300],
    marginTop: 4,
    textAlign: "center",
  },
  trustRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 26,
  },
  trustChip: {
    backgroundColor: "rgba(2, 44, 34, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.full,
  },
  trustChipText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.emerald[100],
  },
  footer: {
    width: "100%",
    alignItems: "center",
    gap: 10,
  },
  loadingHint: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.emerald[300],
  },
  progressTrack: {
    width: SCREEN_WIDTH - 96,
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    overflow: "hidden",
  },
  progressBarWrap: {
    height: "100%",
    borderRadius: 3,
    overflow: "hidden",
  },
  progressBar: {
    flex: 1,
  },
  versionText: {
    fontFamily: FONTS.semibold,
    fontSize: 10.5,
    color: "rgba(255, 255, 255, 0.42)",
    letterSpacing: 0.5,
    marginTop: 4,
  },
});
