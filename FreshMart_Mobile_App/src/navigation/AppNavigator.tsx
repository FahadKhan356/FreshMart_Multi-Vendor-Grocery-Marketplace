import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { MainTabParamList, RootStackParamList } from "../types";
import { useAuthStore } from "../store/authStore";
import { useCartStore } from "../store/cartStore";
import { LoginScreen } from "../screens/LoginScreen";
import { RegisterScreen } from "../screens/RegisterScreen";
import { ForgotPasswordScreen } from "../screens/ForgotPasswordScreen";
import { HomeScreen } from "../screens/HomeScreen";
import { SearchScreen } from "../screens/SearchScreen";
import { CatalogScreen } from "../screens/CatalogScreen";
import { StoresScreen } from "../screens/StoresScreen";
import { StoreDetailScreen } from "../screens/StoreDetailScreen";
import { ProductDetailScreen } from "../screens/ProductDetailScreen";
import { CartScreen } from "../screens/CartScreen";
import { CheckoutScreen } from "../screens/CheckoutScreen";
import { OrderSuccessScreen } from "../screens/OrderSuccessScreen";
import { AccountScreen } from "../screens/AccountScreen";
import { RefundsScreen } from "../screens/RefundsScreen";
import {
  ModernHomeIcon,
  ModernAislesIcon,
  ModernStoresIcon,
  ModernCartIcon,
  ModernAccountIcon,
} from "../components/ModernTabIcons";
import { COLORS, FONTS, RADII } from "../theme/theme";

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

function TabIconWrap({
  focused,
  children,
}: {
  focused: boolean;
  children: React.ReactNode;
}) {
  const scale = useRef(new Animated.Value(focused ? 1 : 0.94)).current;

  useEffect(() => {
    if (focused) {
      scale.setValue(0.82);
      Animated.spring(scale, {
        toValue: 1,
        speed: 22,
        bounciness: 14,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(scale, {
        toValue: 0.94,
        duration: 160,
        useNativeDriver: true,
      }).start();
    }
  }, [focused, scale]);

  return (
    <Animated.View
      style={[
        styles.iconWrap,
        focused && styles.iconWrapActive,
        { transform: [{ scale }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}

function MainTabs() {
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const cartItems = useCartStore((s) => s.items);
  const cartCount = user ? cartItems.reduce((sum, i) => sum + i.quantity, 0) : 0;

  const bottomPadding = Math.max(insets.bottom, 10);

  return (
    <Tab.Navigator
      screenListeners={{
        tabPress: () => {
          Haptics.selectionAsync().catch(() => {});
        },
      }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.fresh[700],
        tabBarInactiveTintColor: COLORS.slate[400],
        tabBarItemStyle: {
          paddingVertical: 2,
          justifyContent: "center",
          alignItems: "center",
        },
        tabBarIconStyle: {
          marginTop: 2,
          marginBottom: 2,
        },
        tabBarLabelStyle: {
          fontFamily: FONTS.bold,
          fontSize: 11,
          marginTop: 4,
          marginBottom: 0,
        },
        tabBarStyle: {
          backgroundColor: COLORS.white,
          borderTopWidth: 1,
          borderTopColor: COLORS.slate[100],
          height: 68 + bottomPadding,
          paddingTop: 9,
          paddingBottom: bottomPadding,
          paddingHorizontal: 10,
          shadowColor: "#0f172a",
          shadowOffset: { width: 0, height: -6 },
          shadowOpacity: 0.06,
          shadowRadius: 16,
          elevation: 10,
        },
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          tabBarLabel: "Home",
          tabBarIcon: ({ focused }) => (
            <TabIconWrap focused={focused}>
              <ModernHomeIcon focused={focused} />
            </TabIconWrap>
          ),
        }}
      />
      <Tab.Screen
        name="CatalogTab"
        component={CatalogScreen}
        options={{
          tabBarLabel: "Aisles",
          tabBarIcon: ({ focused }) => (
            <TabIconWrap focused={focused}>
              <ModernAislesIcon focused={focused} />
            </TabIconWrap>
          ),
        }}
      />
      <Tab.Screen
        name="StoresTab"
        component={StoresScreen}
        options={{
          tabBarLabel: "Stores",
          tabBarIcon: ({ focused }) => (
            <TabIconWrap focused={focused}>
              <ModernStoresIcon focused={focused} />
            </TabIconWrap>
          ),
        }}
      />
      <Tab.Screen
        name="CartTab"
        component={CartScreen}
        options={{
          tabBarLabel: "Cart",
          tabBarBadge: cartCount > 0 ? cartCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: COLORS.fresh[600],
            color: COLORS.white,
            fontFamily: FONTS.extrabold,
            fontSize: 10,
            minWidth: 18,
            height: 18,
            lineHeight: 17,
            top: -3,
          },
          tabBarIcon: ({ focused }) => (
            <TabIconWrap focused={focused}>
              <ModernCartIcon focused={focused} />
            </TabIconWrap>
          ),
        }}
      />
      <Tab.Screen
        name="AccountTab"
        component={AccountScreen}
        options={{
          tabBarLabel: "Account",
          tabBarIcon: ({ focused }) => (
            <TabIconWrap focused={focused}>
              <ModernAccountIcon focused={focused} />
            </TabIconWrap>
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  const user = useAuthStore((s) => s.user);

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName={user ? "MainTabs" : "Login"}
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: COLORS.slate[50] },
        }}
      >
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        <Stack.Screen name="MainTabs" component={MainTabs} />
        <Stack.Screen name="Search" component={SearchScreen} />
        <Stack.Screen name="StoreDetail" component={StoreDetailScreen} />
        <Stack.Screen name="ProductDetail" component={ProductDetailScreen} />
        <Stack.Screen name="Checkout" component={CheckoutScreen} />
        <Stack.Screen name="OrderSuccess" component={OrderSuccessScreen} />
        <Stack.Screen name="Refunds" component={RefundsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    width: 48,
    height: 32,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapActive: {
    backgroundColor: COLORS.fresh[50],
    borderWidth: 1,
    borderColor: COLORS.fresh[200],
  },
});
