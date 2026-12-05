import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useCallback,
  useState,
} from "react";
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Easing,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import { COLORS, RADII } from "../theme/theme";

const SCREEN_HEIGHT = Dimensions.get("window").height;
const SMOOTH_EASE = Easing.bezier(0.16, 1, 0.3, 1);

type Listener = () => void;

interface ScrollRevealContextValue {
  subscribe: (fn: Listener) => () => void;
}

const ScrollRevealContext = createContext<ScrollRevealContextValue | null>(null);

export function useScrollRevealController() {
  const listenersRef = useRef<Set<Listener>>(new Set());
  const lastCheckRef = useRef<number>(0);

  const notifyAll = useCallback(() => {
    listenersRef.current.forEach((fn) => fn());
  }, []);

  const onScroll = useCallback(
    (_e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const now = Date.now();
      if (now - lastCheckRef.current < 32) return;
      lastCheckRef.current = now;
      notifyAll();
    },
    [notifyAll]
  );

  const subscribe = useCallback((fn: Listener) => {
    listenersRef.current.add(fn);
    return () => {
      listenersRef.current.delete(fn);
    };
  }, []);

  const contextValue = useRef<ScrollRevealContextValue>({ subscribe }).current;

  return { onScroll, notifyAll, contextValue };
}

export function ScrollRevealProvider({
  value,
  children,
}: {
  value: ScrollRevealContextValue;
  children: React.ReactNode;
}) {
  return (
    <ScrollRevealContext.Provider value={value}>
      {children}
    </ScrollRevealContext.Provider>
  );
}

interface ScrollRevealProps {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  distance?: number;
  scaleFrom?: number;
  triggerKey?: string | number;
  style?: StyleProp<ViewStyle>;
}

export function ScrollReveal({
  children,
  delay = 0,
  duration = 600,
  distance = 36,
  scaleFrom = 0.94,
  triggerKey,
  style,
}: ScrollRevealProps) {
  const ctx = useContext(ScrollRevealContext);
  const viewRef = useRef<View>(null);
  const revealedRef = useRef(false);
  const [showPlaceholder, setShowPlaceholder] = useState(true);

  const opacity = useRef(new Animated.Value(0)).current;
  const placeholderOpacity = useRef(new Animated.Value(1)).current;
  const translateY = useRef(new Animated.Value(distance)).current;
  const scale = useRef(new Animated.Value(scaleFrom)).current;

  const playReveal = useCallback(() => {
    if (revealedRef.current) return;
    revealedRef.current = true;

    Animated.parallel([
      Animated.timing(placeholderOpacity, {
        toValue: 0,
        duration: 240,
        delay,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: Math.round(duration * 0.85),
        delay,
        easing: SMOOTH_EASE,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        delay,
        easing: SMOOTH_EASE,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration,
        delay,
        easing: SMOOTH_EASE,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setShowPlaceholder(false);
    });
  }, [delay, duration, opacity, placeholderOpacity, scale, translateY]);

  const checkInView = useCallback(() => {
    if (revealedRef.current || !viewRef.current) return;
    viewRef.current.measureInWindow((_x, y, _w, h) => {
      if (revealedRef.current) return;
      const isVisible = (h > 0 || y !== 0) && y < SCREEN_HEIGHT + 20 && y + h > -40;
      if (isVisible) {
        playReveal();
      }
    });
  }, [playReveal]);

  useEffect(() => {
    revealedRef.current = false;
    setShowPlaceholder(true);
    opacity.setValue(0);
    placeholderOpacity.setValue(1);
    translateY.setValue(distance);
    scale.setValue(scaleFrom);

    const t1 = setTimeout(checkInView, 50);
    const t2 = setTimeout(checkInView, 220);

    const unsubscribe = ctx ? ctx.subscribe(checkInView) : undefined;

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      unsubscribe?.();
    };
  }, [
    ctx,
    checkInView,
    distance,
    opacity,
    placeholderOpacity,
    scale,
    scaleFrom,
    translateY,
    triggerKey,
  ]);

  return (
    <View ref={viewRef} collapsable={false} onLayout={checkInView} style={[styles.wrap, style]}>
      {showPlaceholder ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.shimmerOverlay, { opacity: placeholderOpacity }]}
        >
          <ActivityIndicator size="small" color={COLORS.fresh[500]} />
        </Animated.View>
      ) : null}
      <Animated.View
        style={{
          opacity,
          transform: [{ translateY }, { scale }],
        }}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "relative",
  },
  shimmerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.slate[100],
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    alignItems: "center",
    justifyContent: "center",
  },
});
