import React, { useEffect, useState } from "react";
import { Platform } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as Haptics from "expo-haptics";
import { useFonts } from "expo-font";
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";

import { COLORS, FONTS } from "./src/theme/theme";
import { useRiderAuthStore } from "./src/store/riderAuthStore";
import { SplashScreen } from "./src/screens/SplashScreen";
import { LoginScreen } from "./src/screens/LoginScreen";
import { DashboardScreen } from "./src/screens/DashboardScreen";
import { LiveRouteScreen } from "./src/screens/LiveRouteScreen";
import { EarningsScreen } from "./src/screens/EarningsScreen";
import { ProfileScreen } from "./src/screens/ProfileScreen";
import {
  EarningsTabIcon,
  JobsTabIcon,
  ProfileTabIcon,
  RouteTabIcon,
} from "./src/components/RiderIcons";

const Tab = createBottomTabNavigator();

function RiderTabs() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, Platform.OS === "ios" ? 18 : 10);

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarLabelStyle: {
          fontFamily: FONTS.bold,
          fontSize: 11,
          marginTop: 2,
        },
        tabBarStyle: {
          height: 62 + bottomPad,
          paddingTop: 8,
          paddingBottom: bottomPad,
          backgroundColor: COLORS.surface,
          borderTopWidth: 1,
          borderTopColor: COLORS.borderLight,
        },
      }}
      screenListeners={{
        tabPress: () => {
          Haptics.selectionAsync().catch(() => {});
        },
      }}
    >
      <Tab.Screen
        name="Jobs"
        component={DashboardScreen}
        options={{
          tabBarIcon: ({ focused }) => <JobsTabIcon focused={focused} size={23} />,
        }}
      />
      <Tab.Screen
        name="Route"
        component={LiveRouteScreen}
        options={{
          tabBarIcon: ({ focused }) => <RouteTabIcon focused={focused} size={23} />,
        }}
      />
      <Tab.Screen
        name="Earnings"
        component={EarningsScreen}
        options={{
          tabBarIcon: ({ focused }) => <EarningsTabIcon focused={focused} size={23} />,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarIcon: ({ focused }) => <ProfileTabIcon focused={focused} size={23} />,
        }}
      />
    </Tab.Navigator>
  );
}

function RootShell() {
  const rider = useRiderAuthStore((s) => s.rider);
  const hydrated = useRiderAuthStore((s) => s.hydrated);
  const hydrate = useRiderAuthStore((s) => s.hydrate);
  const [splashDone, setSplashDone] = useState(false);

  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  if (!splashDone || !hydrated || !fontsLoaded) {
    return (
      <>
        <StatusBar style="light" />
        <SplashScreen onFinish={() => setSplashDone(true)} />
      </>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar style="dark" />
      {rider ? <RiderTabs /> : <LoginScreen />}
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <RootShell />
    </SafeAreaProvider>
  );
}
