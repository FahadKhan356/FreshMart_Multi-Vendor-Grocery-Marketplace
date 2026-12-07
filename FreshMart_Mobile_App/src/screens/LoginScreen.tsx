import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Sparkles,
  AlertCircle,
  ShieldCheck,
} from "lucide-react-native";
import { RootStackParamList } from "../types";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";
import { BrandLogo } from "../components/BrandLogo";
import { AnimatedReveal } from "../components/AnimatedReveal";
import { useAuthStore, DEMO_CUSTOMER_USER } from "../store/authStore";

type Props = NativeStackScreenProps<RootStackParamList, "Login">;

export function LoginScreen({ navigation, route }: Props) {
  const [email, setEmail] = useState(route.params?.prefillEmail || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loginWithCredentials = useAuthStore((s) => s.loginWithCredentials);

  const handleAutofill = () => {
    setEmail(DEMO_CUSTOMER_USER.email);
    setPassword("Password123!");
    setError(null);
  };

  const handleSignIn = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError("Please enter both your email address and password.");
      return;
    }
    setLoading(true);
    try {
      const res = await loginWithCredentials(email, password);
      if (!res.success) {
        setError(res.error || "Invalid credentials. Please check your email and password.");
        return;
      }
      if (route.params?.redirectTo === "Checkout") {
        navigation.replace("Checkout");
      } else {
        navigation.reset({ index: 0, routes: [{ name: "MainTabs" }] });
      }
    } catch (err: any) {
      setError(err?.message || "Unexpected error during sign-in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <AnimatedReveal delay={40} distance={18}>
            <View style={styles.header}>
              <BrandLogo size="lg" subtitle="ORGANIC DIRECT" />
              <Text style={styles.title}>Welcome Back</Text>
              <Text style={styles.subtitle}>
                Sign in to order fresh organic groceries delivered in 30 minutes.
              </Text>
            </View>
          </AnimatedReveal>

          <AnimatedReveal delay={140} distance={22} scaleFrom={0.97}>
            <View style={styles.card}>
            {/* Demo Quick-fill Helper Pill */}
            <View style={styles.demoPill}>
              <View style={styles.demoLeft}>
                <Sparkles size={15} color={COLORS.emerald[600]} />
                <Text style={styles.demoText}>Demo Customer Account ready</Text>
              </View>
              <TouchableOpacity onPress={handleAutofill} style={styles.autofillBtn}>
                <Text style={styles.autofillText}>Autofill</Text>
              </TouchableOpacity>
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <AlertCircle size={16} color={COLORS.rose[600]} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {/* Email Input */}
            <View style={styles.field}>
              <Text style={styles.label}>Email Address</Text>
              <View style={styles.inputWrap}>
                <Mail size={16} color={COLORS.slate[400]} />
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="customer@freshmart.local"
                  placeholderTextColor={COLORS.slate[400]}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  style={styles.input}
                />
              </View>
            </View>

            {/* Password Input */}
            <View style={styles.field}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Password</Text>
                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate("ForgotPassword", { email: email.trim() || undefined })
                  }
                >
                  <Text style={styles.forgotLink}>Forgot Password?</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.inputWrap}>
                <Lock size={16} color={COLORS.slate[400]} />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••••••"
                  placeholderTextColor={COLORS.slate[400]}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  style={styles.input}
                />
                <TouchableOpacity onPress={() => setShowPassword((v) => !v)}>
                  {showPassword ? (
                    <EyeOff size={16} color={COLORS.slate[500]} />
                  ) : (
                    <Eye size={16} color={COLORS.slate[500]} />
                  )}
                </TouchableOpacity>
              </View>
            </View>

            {/* Primary CTA */}
            <TouchableOpacity
              onPress={handleSignIn}
              disabled={loading}
              activeOpacity={0.9}
              style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.white} size="small" />
              ) : (
                <>
                  <Text style={styles.primaryBtnText}>Sign In to FreshMart</Text>
                  <ArrowRight size={17} color={COLORS.white} />
                </>
              )}
            </TouchableOpacity>

            {/* Trust assurance */}
            <View style={styles.trustRow}>
              <ShieldCheck size={14} color={COLORS.fresh[600]} />
              <Text style={styles.trustText}>
                100% Instant Freshness Guarantee &amp; Cold-Chain Delivery
              </Text>
            </View>

            {/* Footer Switch */}
            <View style={styles.footerRow}>
              <Text style={styles.footerLabel}>New to FreshMart? </Text>
              <TouchableOpacity onPress={() => navigation.navigate("Register")}>
                <Text style={styles.footerLink}>Create New Account</Text>
              </TouchableOpacity>
            </View>
            </View>
          </AnimatedReveal>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.slate[50],
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  header: {
    alignItems: "center",
    marginBottom: 24,
  },
  title: {
    fontFamily: FONTS.extrabold,
    fontSize: 26,
    color: COLORS.slate[900],
    letterSpacing: -0.5,
    marginTop: 18,
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.slate[500],
    textAlign: "center",
    marginTop: 6,
    maxWidth: 300,
    lineHeight: 19,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xxl,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    padding: 22,
    gap: 16,
    ...SHADOWS.card,
  },
  demoPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.emerald[50],
    borderWidth: 1,
    borderColor: COLORS.fresh[200],
    borderRadius: RADII.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  demoLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flex: 1,
  },
  demoText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.emerald[800],
  },
  autofillBtn: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.fresh[200],
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.sm,
  },
  autofillText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.emerald[700],
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.rose[50],
    borderWidth: 1,
    borderColor: COLORS.rose[200],
    borderRadius: RADII.md,
    padding: 12,
  },
  errorText: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.rose[800],
  },
  field: {
    gap: 6,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.slate[700],
  },
  hint: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.slate[400],
  },
  forgotLink: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.fresh[600],
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.slate[50],
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    borderRadius: RADII.md,
    paddingHorizontal: 13,
    height: 48,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 13.5,
    color: COLORS.slate[900],
  },
  primaryBtn: {
    height: 52,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.fresh[600],
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 4,
    ...SHADOWS.fresh,
  },
  primaryBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    color: COLORS.white,
  },
  trustRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingTop: 2,
  },
  trustText: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.slate[500],
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
  },
  footerLabel: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.slate[500],
  },
  footerLink: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.fresh[600],
  },
});
