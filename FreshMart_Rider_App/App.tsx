import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { COLORS } from "./src/theme/theme";

export default function App() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>FreshMart Rider</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.canvas,
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.forest,
  },
});
