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
  User,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  ArrowLeft,
} from "lucide-react-native";
import { RootStackParamList } from "../types";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";
import { BrandLogo } from "../components/BrandLogo";
import { useAuthStore } from "../store/authStore";

type Props = NativeStackScreenProps<RootStackParamList, "Register">;

export function RegisterScreen({ navigation }: Props) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const registerCustomer = useAuthStore((s) => s.registerCustomer);

  const handleRegister = async () => {
    setError(null);
    if (!fullName.trim() || !email.trim()) {
      setError("Please fill in your full name and email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    setLoading(true);
    try {
      const res = await registerCustomer({
        fullName,
        email,
        phone,
        password,
      });
      if (!res.success) {
        setError(res.error || "Unable to create account. Please try again.");
        return;
      }
      navigation.reset({ index: 0, routes: [{ name: "MainTabs" }] });
    } catch (err: any) {
      setError(err?.message || "Unexpected error during registration.");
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
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <ArrowLeft size={18} color={COLORS.slate[700]} />
            <Text style={styles.backText}>Back to Sign In</Text>
          </TouchableOpacity>

          <View style={styles.header}>
            <BrandLogo size="lg" subtitle="JOIN THE MARKETPLACE" />
            <Text style={styles.title}>Create Customer Account</Text>
            <Text style={styles.subtitle}>
              Shop directly from certified local farms, artisan bakeries, and cold-chain grocers.
            </Text>
          </View>

          <View style={styles.card}>
            {error ? (
              <View style={styles.errorBox}>
                <AlertCircle size={16} color={COLORS.rose[600]} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.field}>
              <Text style={styles.label}>Full Name</Text>
              <View style={styles.inputWrap}>
                <User size={16} color={COLORS.slate[400]} />
                <TextInput
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="e.g. Sarah Jenkins"
                  placeholderTextColor={COLORS.slate[400]}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Email Address</Text>
              <View style={styles.inputWrap}>
                <Mail size={16} color={COLORS.slate[400]} />
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor={COLORS.slate[400]}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Phone Number (Optional)</Text>
              <View style={styles.inputWrap}>
                <Phone size={16} color={COLORS.slate[400]} />
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="(555) 234-8901"
                  placeholderTextColor={COLORS.slate[400]}
                  keyboardType="phone-pad"
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.inputWrap}>
                <Lock size={16} color={COLORS.slate[400]} />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="At least 6 characters"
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

            <TouchableOpacity
              onPress={handleRegister}
              disabled={loading}
              activeOpacity={0.9}
              style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.white} size="small" />
              ) : (
                <>
                  <Text style={styles.primaryBtnText}>Create Customer Account</Text>
                  <ArrowRight size={17} color={COLORS.white} />
                </>
              )}
            </TouchableOpacity>

            <View style={styles.footerRow}>
              <Text style={styles.footerLabel}>Already have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate("Login")}>
                <Text style={styles.footerLink}>Sign In</Text>
              </TouchableOpacity>
            </View>
          </View>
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
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingVertical: 6,
    marginBottom: 10,
  },
  backText: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.slate[700],
  },
  header: {
    alignItems: "center",
    marginBottom: 22,
  },
  title: {
    fontFamily: FONTS.extrabold,
    fontSize: 24,
    color: COLORS.slate[900],
    letterSpacing: -0.5,
    marginTop: 16,
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.slate[500],
    textAlign: "center",
    marginTop: 6,
    maxWidth: 310,
    lineHeight: 18,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xxl,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    padding: 22,
    gap: 15,
    ...SHADOWS.card,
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
  label: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.slate[700],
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
