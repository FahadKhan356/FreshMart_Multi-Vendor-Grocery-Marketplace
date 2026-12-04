import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { RootStackParamList } from "../types";
import { useAuthStore } from "../store/authStore";
import { LoginScreen } from "../screens/LoginScreen";
import { RegisterScreen } from "../screens/RegisterScreen";
import { COLORS, FONTS } from "../theme/theme";

const Stack = createNativeStackNavigator<RootStackParamList>();

function PlaceholderScreen() {
  return (
    <View style={styles.placeholder}>
      <Text style={styles.text}>FreshMart Customer Hub</Text>
    </View>
  );
}

export function AppNavigator() {
  const user = useAuthStore((s) => s.user);

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName={user ? "MainTabs" : "Login"}
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COLORS.slate[50] } }}
      >
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen name="MainTabs" component={PlaceholderScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    flex: 1,
    backgroundColor: COLORS.slate[50],
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    fontFamily: FONTS.bold,
    fontSize: 16,
    color: COLORS.slate[800],
  },
});
