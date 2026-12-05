import React, { useState } from "react";
import { View, StyleSheet } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { COLORS } from "./src/theme/theme";
import { AppNavigator } from "./src/navigation/AppNavigator";
import { SplashScreen } from "./src/components/SplashScreen";

export default function App() {
  const [mountApp, setMountApp] = useState(false);
  const [splashDone, setSplashDone] = useState(false);

  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  return (
    <SafeAreaProvider>
      <StatusBar style={splashDone ? "dark" : "light"} />
      <View style={styles.root}>
        {fontsLoaded && mountApp ? <AppNavigator /> : null}
        {fontsLoaded && !splashDone ? (
          <SplashScreen
            onFadeStart={() => setMountApp(true)}
            onFinish={() => setSplashDone(true)}
          />
        ) : null}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.fresh[950],
  },
});
