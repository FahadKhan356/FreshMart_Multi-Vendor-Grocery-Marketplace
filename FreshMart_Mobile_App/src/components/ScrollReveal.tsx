import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useCallback,
} from "react";
import {
  Animated,
  Dimensions,
  Easing,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleProp,
  View,
  ViewStyle,
} from "react-native";

const SCREEN_HEIGHT = Dimensions.get("window").height;
const SMOOTH_EASE = Easing.bezier(0.22, 1, 0.36, 1);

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
    (_e?: NativeSyntheticEvent<NativeScrollEvent>) => {
      const now = Date.now();
      if (now - lastCheckRef.current < 24) return;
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
  variant?: "up" | "left" | "right" | "scale";
  triggerKey?: string | number;
  style?: StyleProp<ViewStyle>;
}

export function ScrollReveal({
  children,
  delay = 0,
  duration = 560,
  distance = 28,
  scaleFrom = 0.95,
  variant = "up",
  triggerKey,
  style,
}: ScrollRevealProps) {
  const ctx = useContext(ScrollRevealContext);
  const viewRef = useRef<View>(null);
  const revealedRef = useRef(false);

  const initialX = variant === "left" ? -14 : variant === "right" ? 14 : 0;
  const initialY = variant === "scale" ? 10 : distance;

  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(initialY)).current;
  const translateX = useRef(new Animated.Value(initialX)).current;
  const scale = useRef(new Animated.Value(scaleFrom)).current;

  const playReveal = useCallback(() => {
    if (revealedRef.current) return;
    revealedRef.current = true;

    const startAnim = () => {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: Math.round(duration * 0.78),
          easing: SMOOTH_EASE,
          useNativeDriver: true,
        }),
        Animated.spring(translateY, {
          toValue: 0,
          tension: 54,
          friction: 9.5,
          useNativeDriver: true,
        }),
        Animated.spring(translateX, {
          toValue: 0,
          tension: 58,
          friction: 10,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          tension: 62,
          friction: 9,
          useNativeDriver: true,
        }),
      ]).start();
    };

    if (delay > 0) {
      setTimeout(startAnim, delay);
    } else {
      startAnim();
    }
  }, [delay, duration, opacity, scale, translateX, translateY]);

  const checkInView = useCallback(() => {
    if (revealedRef.current || !viewRef.current) return;
    viewRef.current.measureInWindow((_x, y, _w, h) => {
      if (revealedRef.current) return;
      const isVisible = (h > 0 || y !== 0) && y < SCREEN_HEIGHT + 40 && y + h > -60;
      if (isVisible) {
        playReveal();
      }
    });
  }, [playReveal]);

  useEffect(() => {
    revealedRef.current = false;
    opacity.setValue(0);
    translateY.setValue(initialY);
    translateX.setValue(initialX);
    scale.setValue(scaleFrom);

    const t1 = setTimeout(checkInView, 40);
    const t2 = setTimeout(checkInView, 180);

    const unsubscribe = ctx ? ctx.subscribe(checkInView) : undefined;

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      unsubscribe?.();
    };
  }, [ctx, checkInView, initialX, initialY, opacity, scale, scaleFrom, translateX, translateY, triggerKey]);

  return (
    <View ref={viewRef} collapsable={false} onLayout={checkInView} style={style}>
      <Animated.View
        style={{
          opacity,
          transform: [{ translateY }, { translateX }, { scale }],
        }}
      >
        {children}
      </Animated.View>
    </View>
  );
}
