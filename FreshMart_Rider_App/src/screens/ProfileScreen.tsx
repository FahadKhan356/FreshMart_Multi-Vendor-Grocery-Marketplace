import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import {
  ShieldCheck,
  Bike,
  Bell,
  LogOut,
  Check,
  Save,
  PackageCheck,
} from "lucide-react-native";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";
import { useRiderAuthStore } from "../store/riderAuthStore";
import {
  fetchRiderProfile,
  markAllNotificationsRead,
  saveRiderProfile,
} from "../lib/riderApi";
import type { RiderNotification } from "../types";

const VEHICLE_OPTIONS = ["Eco E-Bike", "Electric Scooter", "Cargo Bike", "Compact Car"];

export function ProfileScreen() {
  const rider = useRiderAuthStore((s) => s.rider);
  const setProfile = useRiderAuthStore((s) => s.setProfile);
  const logout = useRiderAuthStore((s) => s.logout);

  const [fullName, setFullName] = useState(rider?.fullName || "");
  const [phone, setPhone] = useState(rider?.phone || "");
  const [vehicle, setVehicle] = useState(rider?.vehicle || "Eco E-Bike");
  const [equipment, setEquipment] = useState(
    rider?.equipment || "Thermal Cold-Chain Box (40L)"
  );
  const [completedCount, setCompletedCount] = useState(0);
  const [notifications, setNotifications] = useState<RiderNotification[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadProfile = useCallback(async () => {
    if (!rider?.id) return;
    try {
      const res = await fetchRiderProfile(rider.id);
      if (res.success && res.profile) {
        setFullName(res.profile.fullName);
        setPhone(res.profile.phone);
        setVehicle(res.profile.vehicle);
        setEquipment(res.profile.equipment);
        setProfile(res.profile);
        setCompletedCount(res.completedCount || 0);
        setNotifications(res.notifications || []);
      }
    } finally {
      setRefreshing(false);
    }
  }, [rider?.id, setProfile]);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile])
  );

  const handleSave = async () => {
    if (!rider?.id || saving) return;
    if (!fullName.trim()) {
      Alert.alert("Missing Name", "Please enter your full name.");
      return;
    }
    setSaving(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const res = await saveRiderProfile(rider.id, {
      fullName: fullName.trim(),
      phone: phone.trim(),
      vehicle: vehicle.trim(),
      equipment: equipment.trim(),
    });
    if (res.success) {
      setProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
        vehicle: vehicle.trim(),
        equipment: equipment.trim(),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert("Saved", "Your rider profile and vehicle details have been updated.");
    } else {
      Alert.alert("Save Failed", res.error || "Could not update profile.");
    }
    setSaving(false);
  };

  const handleMarkRead = async () => {
    if (!rider?.id) return;
    await markAllNotificationsRead(rider.id);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleSignOut = () => {
    Alert.alert("Sign Out", "End your current session on FreshMart Rider?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: () => {
          logout();
        },
      },
    ]);
  };

  const initials = (rider?.fullName || "FR")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.topBar}>
        <Text style={styles.headerTitle}>Rider Profile</Text>
        <Text style={styles.headerSub}>Vehicle, thermal gear &amp; alerts</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadProfile();
            }}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* Identity Card */}
        <View style={[styles.profileHero, SHADOWS.card]}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{rider?.fullName || "FreshMart Rider"}</Text>
            <Text style={styles.email}>{rider?.email}</Text>
            <View style={styles.badgesRow}>
              <View style={styles.verifiedPill}>
                <ShieldCheck size={12} color={COLORS.forest} />
                <Text style={styles.verifiedText}>Verified Rider</Text>
              </View>
              <View style={styles.tripsPill}>
                <PackageCheck size={12} color={COLORS.amberDark} />
                <Text style={styles.tripsText}>{completedCount} delivered</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Vehicle & Details Editor */}
        <View style={[styles.card, SHADOWS.card]}>
          <View style={styles.cardHeader}>
            <Bike size={16} color={COLORS.primary} />
            <Text style={styles.cardTitle}>Rider &amp; Vehicle Settings</Text>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Full Name</Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Your name"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Phone Number</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="+1 (718) 555-0194"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="phone-pad"
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Delivery Vehicle</Text>
            <View style={styles.chipsWrap}>
              {VEHICLE_OPTIONS.map((v) => {
                const active = vehicle === v;
                return (
                  <TouchableOpacity
                    key={v}
                    onPress={() => setVehicle(v)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    {active && <Check size={12} color={COLORS.white} />}
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {v}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Cold-Chain Equipment</Text>
            <TextInput
              value={equipment}
              onChangeText={setEquipment}
              placeholder="Thermal Cold-Chain Box (40L)"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>

          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
            style={styles.saveBtn}
          >
            {saving ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <>
                <Save size={16} color={COLORS.white} />
                <Text style={styles.saveBtnText}>Save Profile</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Notifications */}
        <View style={[styles.card, SHADOWS.card]}>
          <View style={styles.notifHeader}>
            <View style={styles.cardHeader}>
              <Bell size={16} color={COLORS.primary} />
              <Text style={styles.cardTitle}>
                Dispatch Alerts {unreadCount > 0 ? `(${unreadCount})` : ""}
              </Text>
            </View>
            {unreadCount > 0 && (
              <TouchableOpacity onPress={handleMarkRead}>
                <Text style={styles.markRead}>Mark all read</Text>
              </TouchableOpacity>
            )}
          </View>

          {notifications.length === 0 ? (
            <Text style={styles.emptyNotif}>No dispatch notifications yet.</Text>
          ) : (
            notifications.slice(0, 6).map((n, idx) => (
              <View
                key={n.id}
                style={[
                  styles.notifRow,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: COLORS.borderLight },
                ]}
              >
                <View style={styles.notifTop}>
                  <Text style={styles.notifTitle}>{n.title}</Text>
                  {!n.isRead && <View style={styles.unreadDot} />}
                </View>
                <Text style={styles.notifMsg}>{n.message}</Text>
              </View>
            ))
          )}
        </View>

        {/* Sign Out */}
        <TouchableOpacity
          onPress={handleSignOut}
          activeOpacity={0.85}
          style={styles.logoutBtn}
        >
          <LogOut size={17} color={COLORS.danger} />
          <Text style={styles.logoutText}>Sign Out of Rider App</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  topBar: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  headerTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 20,
    color: COLORS.text,
  },
  headerSub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  scroll: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  profileHero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: COLORS.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: FONTS.extrabold,
    fontSize: 20,
    color: COLORS.white,
  },
  name: {
    fontFamily: FONTS.extrabold,
    fontSize: 17,
    color: COLORS.text,
  },
  email: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  badgesRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
  },
  verifiedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  verifiedText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.forest,
  },
  tripsPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.amberLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  tripsText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.amberDark,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  cardTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.text,
  },
  field: {
    gap: 5,
  },
  label: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  input: {
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text,
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceAlt,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
  },
  chipText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: COLORS.white,
  },
  saveBtn: {
    height: 48,
    borderRadius: RADII.md,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 4,
  },
  saveBtnText: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.white,
  },
  notifHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  markRead: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.primary,
  },
  emptyNotif: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.textMuted,
    paddingVertical: 6,
  },
  notifRow: {
    paddingVertical: 10,
    gap: 3,
  },
  notifTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  notifTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
  },
  notifMsg: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  logoutBtn: {
    height: 50,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.dangerLight,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  logoutText: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.danger,
  },
});
