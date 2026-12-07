import React, { useState, useEffect } from "react";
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
import * as Haptics from "expo-haptics";
import {
  ArrowLeft,
  Mail,
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react-native";
import { RootStackParamList } from "../types";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";
import { BrandLogo } from "../components/BrandLogo";
import { AnimatedReveal } from "../components/AnimatedReveal";
import { useAuthStore } from "../store/authStore";

type Props = NativeStackScreenProps<RootStackParamList, "ForgotPassword">;

type Step = "request" | "verify" | "done";

export function ForgotPasswordScreen({ navigation, route }: Props) {
  const [step, setStep] = useState<Step>("request");
  const [email, setEmail] = useState(route.params?.email || "");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isDemoAccount, setIsDemoAccount] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const requestPasswordReset = useAuthStore((s) => s.requestPasswordReset);
  const verifyAndResetPassword = useAuthStore((s) => s.verifyAndResetPassword);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => {
      setCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleSendReset = async () => {
    setError(null);
    setInfoMessage(null);
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      const res = await requestPasswordReset(email);
      if (!res.success) {
        setError(res.error || "Could not send reset email.");
        return;
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setInfoMessage(res.message || "Password reset instructions sent to your email.");
      setIsDemoAccount(Boolean(res.isDemo));
      setCooldown(30);
      setStep("verify");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await requestPasswordReset(email);
      if (!res.success) {
        setError(res.error || "Could not resend reset email.");
        return;
      }
      setInfoMessage(`Reset email re-sent to ${email.trim().toLowerCase()}.`);
      setCooldown(30);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndUpdate = async () => {
    setError(null);
    if (otp.trim().length < 6) {
      setError("Please enter the 6-digit verification code from your email.");
      return;
    }
    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match. Please double-check.");
      return;
    }

    setLoading(true);
    try {
      const res = await verifyAndResetPassword({
        email,
        otp,
        newPassword,
      });
      if (!res.success) {
        setError(res.error || "Invalid or expired verification code.");
        return;
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setStep("done");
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

          <AnimatedReveal delay={40} distance={18}>
            <View style={styles.header}>
              <BrandLogo size="lg" subtitle="ACCOUNT RECOVERY" />
              <Text style={styles.title}>
                {step === "request"
                  ? "Forgot Password?"
                  : step === "verify"
                  ? "Check Your Email"
                  : "Password Updated!"}
              </Text>
              <Text style={styles.subtitle}>
                {step === "request"
                  ? "Enter your registered email and we'll send you reset instructions."
                  : step === "verify"
                  ? "Enter the 6-digit recovery code sent to your inbox to set a new password."
                  : "Your FreshMart customer password has been securely updated."}
              </Text>
            </View>
          </AnimatedReveal>

          <AnimatedReveal delay={120} distance={22} scaleFrom={0.97} triggerKey={step}>
            <View style={styles.card}>
              {error ? (
                <View style={styles.errorBox}>
                  <AlertCircle size={16} color={COLORS.rose[600]} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              {step === "request" ? (
                <>
                  <View style={styles.field}>
                    <Text style={styles.label}>Registered Email Address</Text>
                    <View style={styles.inputWrap}>
                      <Mail size={16} color={COLORS.slate[400]} />
                      <TextInput
                        value={email}
                        onChangeText={setEmail}
                        placeholder="you@example.com"
                        placeholderTextColor={COLORS.slate[400]}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        autoComplete="email"
                        style={styles.input}
                      />
                    </View>
                  </View>

                  <TouchableOpacity
                    onPress={handleSendReset}
                    disabled={loading}
                    activeOpacity={0.9}
                    style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
                  >
                    {loading ? (
                      <ActivityIndicator color={COLORS.white} size="small" />
                    ) : (
                      <>
                        <Text style={styles.primaryBtnText}>Send Reset Instructions</Text>
                        <ArrowRight size={17} color={COLORS.white} />
                      </>
                    )}
                  </TouchableOpacity>

                  <View style={styles.trustRow}>
                    <ShieldCheck size={14} color={COLORS.fresh[600]} />
                    <Text style={styles.trustText}>
                      Protected by Supabase Encrypted Auth Recovery
                    </Text>
                  </View>
                </>
              ) : step === "verify" ? (
                <>
                  {infoMessage ? (
                    <View style={styles.infoBox}>
                      <CheckCircle2 size={16} color={COLORS.fresh[600]} />
                      <Text style={styles.infoText}>{infoMessage}</Text>
                    </View>
                  ) : null}

                  {isDemoAccount ? (
                    <TouchableOpacity
                      onPress={() =>
                        navigation.navigate("Login", { prefillEmail: email.trim().toLowerCase() })
                      }
                      style={styles.primaryBtn}
                    >
                      <Text style={styles.primaryBtnText}>Back to Login with Demo Account</Text>
                      <ArrowRight size={17} color={COLORS.white} />
                    </TouchableOpacity>
                  ) : (
                    <>
                      <View style={styles.field}>
                        <Text style={styles.label}>6-Digit Verification Code</Text>
                        <View style={styles.inputWrap}>
                          <KeyRound size={16} color={COLORS.slate[400]} />
                          <TextInput
                            value={otp}
                            onChangeText={setOtp}
                            placeholder="123456"
                            placeholderTextColor={COLORS.slate[400]}
                            keyboardType="number-pad"
                            maxLength={8}
                            style={styles.input}
                          />
                        </View>
                      </View>

                      <View style={styles.field}>
                        <Text style={styles.label}>New Password</Text>
                        <View style={styles.inputWrap}>
                          <Lock size={16} color={COLORS.slate[400]} />
                          <TextInput
                            value={newPassword}
                            onChangeText={setNewPassword}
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

                      <View style={styles.field}>
                        <Text style={styles.label}>Confirm New Password</Text>
                        <View style={styles.inputWrap}>
                          <Lock size={16} color={COLORS.slate[400]} />
                          <TextInput
                            value={confirmPassword}
                            onChangeText={setConfirmPassword}
                            placeholder="Re-enter new password"
                            placeholderTextColor={COLORS.slate[400]}
                            secureTextEntry={!showPassword}
                            autoCapitalize="none"
                            style={styles.input}
                          />
                        </View>
                      </View>

                      <TouchableOpacity
                        onPress={handleVerifyAndUpdate}
                        disabled={loading}
                        activeOpacity={0.9}
                        style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
                      >
                        {loading ? (
                          <ActivityIndicator color={COLORS.white} size="small" />
                        ) : (
                          <>
                            <Text style={styles.primaryBtnText}>Update Password</Text>
                            <ArrowRight size={17} color={COLORS.white} />
                          </>
                        )}
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={handleResend}
                        disabled={cooldown > 0 || loading}
                        style={styles.resendRow}
                      >
                        <RefreshCw
                          size={13}
                          color={cooldown > 0 ? COLORS.slate[400] : COLORS.fresh[600]}
                        />
                        <Text
                          style={[
                            styles.resendText,
                            cooldown > 0 && { color: COLORS.slate[400] },
                          ]}
                        >
                          {cooldown > 0
                            ? `Resend email in ${cooldown}s`
                            : "Didn't receive it? Resend Email"}
                        </Text>
                      </TouchableOpacity>
                    </>
                  )}
                </>
              ) : (
                <View style={styles.successState}>
                  <View style={styles.successCircle}>
                    <CheckCircle2 size={42} color={COLORS.fresh[600]} />
                  </View>
                  <Text style={styles.successTitle}>You&apos;re All Set!</Text>
                  <Text style={styles.successDesc}>
                    Your password for <Text style={styles.boldEmail}>{email}</Text> has been
                    updated. Sign in now to continue shopping fresh groceries.
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      navigation.reset({
                        index: 0,
                        routes: [
                          {
                            name: "Login",
                            params: { prefillEmail: email.trim().toLowerCase() },
                          },
                        ],
                      })
                    }
                    activeOpacity={0.9}
                    style={[styles.primaryBtn, { width: "100%" }]}
                  >
                    <Text style={styles.primaryBtnText}>Sign In with New Password</Text>
                    <ArrowRight size={17} color={COLORS.white} />
                  </TouchableOpacity>
                </View>
              )}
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
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingVertical: 6,
    marginBottom: 14,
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
    fontSize: 25,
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
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: COLORS.fresh[50],
    borderWidth: 1,
    borderColor: COLORS.fresh[200],
    borderRadius: RADII.md,
    padding: 12,
  },
  infoText: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.fresh[800],
    lineHeight: 17,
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
  resendRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingTop: 6,
  },
  resendText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.fresh[600],
  },
  successState: {
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  successCircle: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: COLORS.fresh[100],
    alignItems: "center",
    justifyContent: "center",
  },
  successTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 20,
    color: COLORS.slate[900],
  },
  successDesc: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.slate[500],
    textAlign: "center",
    lineHeight: 19,
  },
  boldEmail: {
    fontFamily: FONTS.bold,
    color: COLORS.slate[800],
  },
});
