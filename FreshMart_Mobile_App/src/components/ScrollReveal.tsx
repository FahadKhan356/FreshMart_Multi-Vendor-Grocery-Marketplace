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
      if (now - lastCheckRef.current < 45) return;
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
  duration = 620,
  distance = 40,
  scaleFrom = 0.93,
  triggerKey,
  style,
}: ScrollRevealProps) {
  const ctx = useContext(ScrollRevealContext);
  const viewRef = useRef<View>(null);
  const revealedRef = useRef(false);

  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(distance)).current;
  const scale = useRef(new Animated.Value(scaleFrom)).current;

  const playReveal = useCallback(() => {
    if (revealedRef.current) return;
    revealedRef.current = true;

    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: Math.round(duration * 0.82),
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
    ]).start();
  }, [delay, duration, opacity, scale, translateY]);

  const checkInView = useCallback(() => {
    if (revealedRef.current || !viewRef.current) return;
    viewRef.current.measureInWindow((_x, y, _w, h) => {
      if (revealedRef.current) return;
      // Reveal as soon as the top of the card enters the lower viewport threshold
      const isVisible = (h > 0 || y !== 0) && y < SCREEN_HEIGHT - 24 && y + h > -40;
      if (isVisible) {
        playReveal();
      }
    });
  }, [playReveal]);

  useEffect(() => {
    revealedRef.current = false;
    opacity.setValue(0);
    translateY.setValue(distance);
    scale.setValue(scaleFrom);

    // Check shortly after layout settles for above-the-fold items
    const t1 = setTimeout(checkInView, 120);
    const t2 = setTimeout(checkInView, 320);

    const unsubscribe = ctx ? ctx.subscribe(checkInView) : undefined;

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      unsubscribe?.();
    };
  }, [ctx, checkInView, distance, opacity, scale, scaleFrom, translateY, triggerKey]);

  return (
    <View ref={viewRef} collapsable={false} onLayout={checkInView} style={style}>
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
