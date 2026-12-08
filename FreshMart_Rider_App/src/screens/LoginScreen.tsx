import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Mail, Lock, Eye, EyeOff, ArrowRight, Sparkles, AlertCircle, Bike } from "lucide-react-native";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";
import { RiderBrandEmblem } from "../components/RiderIcons";
import { useRiderAuthStore } from "../store/riderAuthStore";

export function LoginScreen() {
  const login = useRiderAuthStore((s) => s.login);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleQuickFill = () => {
    Haptics.selectionAsync().catch(() => {});
    setEmail("courier@freshmart.local");
    setPassword("Password123!");
    setError(null);
  };

  const handleSignIn = async () => {
    if (loading) return;
    setError(null);
    setLoading(true);
    const res = await login(email, password);
    if (!res.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setError(res.error || "Sign in failed.");
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    setLoading(false);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header Brand */}
          <View style={styles.header}>
            <RiderBrandEmblem size={60} />
            <View style={styles.badge}>
              <Bike size={13} color={COLORS.forest} />
              <Text style={styles.badgeText}>RIDER PARTNER APP</Text>
            </View>
            <Text style={styles.title}>Welcome Back, Rider</Text>
            <Text style={styles.subtitle}>
              Sign in to go online, accept local pickups, and track your daily payouts.
            </Text>
          </View>

          {/* Main Card */}
          <View style={[styles.card, SHADOWS.card]}>
            {/* Quick Demo Fill */}
            <View style={styles.demoBox}>
              <View style={styles.demoLeft}>
                <Sparkles size={16} color={COLORS.primary} />
                <View>
                  <Text style={styles.demoTitle}>Demo Rider Ready</Text>
                  <Text style={styles.demoSub}>courier@freshmart.local</Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={handleQuickFill}
                activeOpacity={0.8}
                style={styles.demoBtn}
              >
                <Text style={styles.demoBtnText}>Autofill</Text>
              </TouchableOpacity>
            </View>

            {error && (
              <View style={styles.errorBox}>
                <AlertCircle size={16} color={COLORS.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {/* Email */}
            <View style={styles.field}>
              <Text style={styles.label}>Rider Email</Text>
              <View style={styles.inputRow}>
                <Mail size={18} color={COLORS.textMuted} />
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="courier@freshmart.local"
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoCorrect={false}
                />
              </View>
            </View>

            {/* Password */}
            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.inputRow}>
                <Lock size={18} color={COLORS.textMuted} />
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Enter your password"
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry={!showPassword}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((v) => !v)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  {showPassword ? (
                    <EyeOff size={18} color={COLORS.textSecondary} />
                  ) : (
                    <Eye size={18} color={COLORS.textSecondary} />
                  )}
                </TouchableOpacity>
              </View>
            </View>

            {/* Submit CTA */}
            <TouchableOpacity
              onPress={handleSignIn}
              disabled={loading}
              activeOpacity={0.88}
              style={[styles.cta, loading && { opacity: 0.7 }]}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <>
                  <Text style={styles.ctaText}>Start Shift &amp; Sign In</Text>
                  <ArrowRight size={18} color={COLORS.white} />
                </>
              )}
            </TouchableOpacity>
          </View>

          <Text style={styles.footerNote}>
            FreshMart Cold-Chain Logistics • Sub-4°C Verified
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.canvas,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  header: {
    alignItems: "center",
    marginBottom: 24,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.primaryLight,
  },
  badgeText: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.forest,
    letterSpacing: 0.8,
  },
  title: {
    fontFamily: FONTS.extrabold,
    fontSize: 26,
    color: COLORS.text,
    marginTop: 12,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 19,
    maxWidth: 300,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 16,
  },
  demoBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: "#BBF7D0",
    borderRadius: RADII.md,
    padding: 12,
  },
  demoLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  demoTitle: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.forest,
  },
  demoSub: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.primaryDark,
  },
  demoBtn: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: "#BBF7D0",
  },
  demoBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.primaryDark,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.dangerLight,
    padding: 12,
    borderRadius: RADII.md,
  },
  errorText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.danger,
    flex: 1,
  },
  field: {
    gap: 6,
  },
  label: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    height: 50,
    gap: 10,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 14,
    color: COLORS.text,
  },
  cta: {
    height: 52,
    borderRadius: RADII.md,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 4,
  },
  ctaText: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.white,
  },
  footerNote: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.textMuted,
    textAlign: "center",
    marginTop: 22,
  },
});
