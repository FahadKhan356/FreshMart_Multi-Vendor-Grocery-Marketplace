import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  StyleSheet,
  RefreshControl,
  Modal,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useRoute, RouteProp, useFocusEffect } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  Package,
  MapPin,
  Map,
  CreditCard,
  Heart,
  Star,
  Bell,
  Sparkles,
  LogOut,
  Plus,
  Edit3,
  Trash2,
  Check,
  CheckCheck,
  ShoppingBasket,
  X,
  ArrowRight,
} from "lucide-react-native";
import {
  CustomerAddress,
  CustomerNotification,
  MainTabParamList,
  ProductReview,
  RootStackParamList,
  WishlistEntry,
} from "../types";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";
import { LocationPickerModal, PickedLocation } from "../components/LocationPickerModal";
import { DraggableBottomSheet } from "../components/DraggableBottomSheet";
import { CustomerLiveTrackModal } from "../components/CustomerLiveTrackModal";
import { AnimatedReveal } from "../components/AnimatedReveal";
import { useAuthStore } from "../store/authStore";
import { useCartStore } from "../store/cartStore";
import {
  deleteAddressMobile,
  deleteReviewMobile,
  getCustomerAddresses,
  getCustomerNotifications,
  getCustomerOrdersWithTracking,
  getCustomerReviews,
  getCustomerWishlist,
  markNotificationReadMobile,
  saveAddressMobile,
  setDefaultAddressMobile,
  toggleWishlistMobile,
} from "../lib/dataService";
import { formatPrice, getInitials, getOrderProgress } from "../utils/format";

type TabType = "orders" | "addresses" | "payments" | "wishlist" | "reviews" | "notifications";

export function AccountScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<MainTabParamList, "AccountTab">>();
  const { user, logout } = useAuthStore();
  const addItem = useCartStore((s) => s.addItem);

  const [activeTab, setActiveTab] = useState<TabType>(route.params?.tab || "orders");
  const [orders, setOrders] = useState<any[]>([]);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [wishlist, setWishlist] = useState<WishlistEntry[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [notifications, setNotifications] = useState<CustomerNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reorderedId, setReorderedId] = useState<string | null>(null);

  // Address modal state
  const [addrModalOpen, setAddrModalOpen] = useState(false);
  const [mapPickerOpen, setMapPickerOpen] = useState(false);
  const [liveTrackOrder, setLiveTrackOrder] = useState<{ id: string; orderNumber: string } | null>(null);
  const [editingAddrId, setEditingAddrId] = useState<string | null>(null);
  const [savingAddr, setSavingAddr] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: "Home",
    fullName: "",
    phone: "",
    address: "",
    apartment: "",
    city: "",
    state: "",
    zipCode: "",
    instructions: "",
    isDefault: false,
  });

  useEffect(() => {
    if (route.params?.tab) {
      setActiveTab(route.params.tab);
    }
  }, [route.params?.tab]);

  const loadAll = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    try {
      const [ords, addrs, wish, revs, notifs] = await Promise.all([
        getCustomerOrdersWithTracking(user.id),
        getCustomerAddresses(user.id),
        getCustomerWishlist(user.id),
        getCustomerReviews(user.id),
        getCustomerNotifications(user.id),
      ]);
      setOrders(ords);
      setAddresses(addrs);
      setWishlist(wish);
      setReviews(revs);
      setNotifications(notifs);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  const handleLogout = async () => {
    await logout();
    navigation.reset({ index: 0, routes: [{ name: "Login" }] });
  };

  const handleReorder = (order: any) => {
    let count = 0;
    for (const vo of order.vendor_orders || []) {
      for (const it of vo.order_items || []) {
        addItem({
          id: it.product_id || it.id,
          name: it.name,
          price: Number(it.price),
          unit: it.unit || "Each",
          image:
            "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=400&q=80",
          storeId: vo.store_id,
          storeName: vo.stores?.name || "FreshMart Partner",
          stock: 50,
          quantity: it.quantity,
        });
        count++;
      }
    }
    if (count > 0) {
      setReorderedId(order.id);
      setTimeout(() => setReorderedId(null), 1600);
    }
  };

  const openNewAddress = () => {
    setEditingAddrId(null);
    setAddrForm({
      label: "Home",
      fullName: user?.fullName || "",
      phone: user?.phone || "",
      address: "",
      apartment: "",
      city: "",
      state: "",
      zipCode: "",
      instructions: "",
      isDefault: addresses.length === 0,
    });
    setAddrModalOpen(true);
  };

  const openEditAddress = (a: CustomerAddress) => {
    setEditingAddrId(a.id);
    setAddrForm({
      label: a.label,
      fullName: a.full_name,
      phone: a.phone,
      address: a.address,
      apartment: a.apartment || "",
      city: a.city,
      state: a.state,
      zipCode: a.zip_code,
      instructions: a.instructions || "",
      isDefault: a.is_default,
    });
    setAddrModalOpen(true);
  };

  const handleSaveAddress = async () => {
    if (!user?.id || !addrForm.address.trim() || !addrForm.city.trim()) return;
    setSavingAddr(true);
    const res = await saveAddressMobile({
      id: editingAddrId || undefined,
      userId: user.id,
      ...addrForm,
    });
    if (res.success) {
      const refreshed = await getCustomerAddresses(user.id);
      setAddresses(refreshed);
      setAddrModalOpen(false);
    }
    setSavingAddr(false);
  };

  const handleDeleteAddress = async (addrId: string) => {
    if (!user?.id) return;
    const res = await deleteAddressMobile(user.id, addrId);
    if (res.success) setAddresses((prev) => prev.filter((a) => a.id !== addrId));
  };

  const handleSetDefault = async (addrId: string) => {
    if (!user?.id) return;
    const res = await setDefaultAddressMobile(user.id, addrId);
    if (res.success) {
      const refreshed = await getCustomerAddresses(user.id);
      setAddresses(refreshed);
    }
  };

  const handleRemoveWishlist = async (productId: string) => {
    if (!user?.id) return;
    const res = await toggleWishlistMobile(user.id, productId);
    if (res.success) setWishlist((prev) => prev.filter((w) => w.product_id !== productId));
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (!user?.id) return;
    const res = await deleteReviewMobile(user.id, reviewId);
    if (res.success) setReviews((prev) => prev.filter((r) => r.id !== reviewId));
  };

  const handleMarkRead = async (notificationId?: string) => {
    if (!user?.id) return;
    const res = await markNotificationReadMobile(user.id, notificationId);
    if (res.success) {
      setNotifications((prev) =>
        prev.map((n) => (!notificationId || n.id === notificationId ? { ...n, is_read: true } : n))
      );
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.guestSafe}>
        <Text style={styles.guestTitle}>Sign In to FreshMart</Text>
        <Text style={styles.guestSub}>
          Track live cold-chain deliveries, manage saved addresses, wishlist, and freshness claims.
        </Text>
        <TouchableOpacity
          onPress={() => navigation.navigate("Login")}
          style={styles.guestBtn}
        >
          <Text style={styles.guestBtnText}>Sign In / Create Account</Text>
          <ArrowRight size={16} color={COLORS.white} />
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const activeOrder = orders.find(
    (o) => o.order_status !== "delivered" && o.order_status !== "cancelled"
  );
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {/* Profile Header */}
      <View style={styles.profileHeader}>
        <View style={styles.profileTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitials(user.fullName)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName} numberOfLines={1}>
              {user.fullName}
            </Text>
            <Text style={styles.userEmail} numberOfLines={1}>
              {user.email}
            </Text>
            <View style={styles.memberRow}>
              <View style={styles.memberBadge}>
                <Text style={styles.memberBadgeText}>★ FRESHMART MEMBER</Text>
              </View>
              <Text style={styles.orderCountText}>{orders.length} Orders</Text>
            </View>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
            <LogOut size={16} color={COLORS.rose[600]} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={() => navigation.navigate("Refunds")}
          style={styles.guaranteeCta}
        >
          <Sparkles size={15} color={COLORS.harvest[600]} />
          <Text style={styles.guaranteeCtaText}>Freshness Guarantee &amp; Refund Claims</Text>
          <ArrowRight size={14} color={COLORS.harvest[700]} />
        </TouchableOpacity>

        {/* Horizontal Tab Bar */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsScroll}
        >
          {[
            { id: "orders", label: "Orders", icon: Package },
            { id: "wishlist", label: `Favorites (${wishlist.length})`, icon: Heart },
            { id: "addresses", label: "Addresses", icon: MapPin },
            { id: "payments", label: "Payments", icon: CreditCard },
            { id: "reviews", label: `Reviews (${reviews.length})`, icon: Star },
            { id: "notifications", label: "Alerts", icon: Bell, badge: unreadCount },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                onPress={() => setActiveTab(t.id as TabType)}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
              >
                <Icon size={14} color={active ? COLORS.white : COLORS.slate[600]} />
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{t.label}</Text>
                {t.badge ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{t.badge}</Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.fresh[600]}
          />
        }
      >
        {loading ? (
          <View style={styles.centerCard}>
            <ActivityIndicator color={COLORS.fresh[600]} />
            <Text style={styles.mutedText}>Loading your account data...</Text>
          </View>
        ) : (
          <AnimatedReveal triggerKey={activeTab} delay={60} distance={28} duration={600}>
            {activeTab === "orders" ? (
          <View style={{ gap: 16 }}>
            {/* Live Active Order Tracking Card */}
            {activeOrder ? (
              <View style={styles.trackingCard}>
                <View style={styles.trackingTop}>
                  <View style={styles.liveRow}>
                    <View style={styles.liveDot} />
                    <Text style={styles.liveTitle}>ACTIVE ORDER TRACKING</Text>
                  </View>
                  <Text style={styles.trackingOrderNum}>#{activeOrder.order_number}</Text>
                </View>

                <View style={styles.trackingStats}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.trackLabel}>Delivery Window</Text>
                    <Text style={styles.trackVal}>
                      {activeOrder.delivery_window || "30-Min Express"}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.trackLabel}>Current Stage</Text>
                    <Text style={styles.trackVal}>{getOrderProgress(activeOrder).stepLabel}</Text>
                  </View>
                </View>

                <View style={styles.tempBox}>
                  <Text style={styles.trackLabel}>Cold-Chain Thermal Bag</Text>
                  <Text style={styles.tempVal}>
                    {activeOrder.vendor_orders?.[0]?.deliveries?.[0]?.bag_temp_celsius
                      ? `${activeOrder.vendor_orders[0].deliveries[0].bag_temp_celsius}°C (Verified)`
                      : "Below 4.0°C (Cold-Chain Monitored)"}
                  </Text>
                </View>

                <View style={{ gap: 6 }}>
                  <View style={styles.progressLabels}>
                    <Text style={styles.stepText}>Placed</Text>
                    <Text style={styles.stepText}>Preparing</Text>
                    <Text style={styles.stepText}>En Route</Text>
                    <Text style={styles.stepText}>Delivered</Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${getOrderProgress(activeOrder).pct}%` },
                      ]}
                    />
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() =>
                    setLiveTrackOrder({
                      id: activeOrder.id,
                      orderNumber: activeOrder.order_number,
                    })
                  }
                  activeOpacity={0.85}
                  style={styles.trackMapBtn}
                >
                  <MapPin size={16} color="#052E16" />
                  <Text style={styles.trackMapBtnText}>Track Rider Live on Map</Text>
                  <ArrowRight size={15} color="#052E16" />
                </TouchableOpacity>
              </View>
            ) : null}

            {/* Order History */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Order History ({orders.length})</Text>
              {orders.length === 0 ? (
                <Text style={styles.mutedText}>You haven&apos;t placed any orders yet.</Text>
              ) : (
                <View style={{ gap: 14 }}>
                  {orders.map((order) => {
                    const storeNames = (order.vendor_orders || [])
                      .map((vo: any) => vo.stores?.name)
                      .filter(Boolean);
                    const itemCount = (order.vendor_orders || []).reduce(
                      (s: number, vo: any) => s + (vo.order_items?.length || 0),
                      0
                    );
                    return (
                      <View key={order.id} style={styles.orderItem}>
                        <View style={styles.orderRowTop}>
                          <Text style={styles.orderNum}>#{order.order_number}</Text>
                          <Text style={styles.orderTotal}>
                            {formatPrice(Number(order.total_amount))}
                          </Text>
                        </View>
                        <Text style={styles.orderMeta}>
                          {new Date(order.created_at).toLocaleDateString()} • {itemCount} items from{" "}
                          {storeNames.length > 0 ? storeNames.join(", ") : "FreshMart Partner"}
                        </Text>
                        <View style={styles.orderPills}>
                          <View style={styles.statusPillGrey}>
                            <Text style={styles.statusPillGreyText}>{order.order_status}</Text>
                          </View>
                          <View style={styles.statusPillGreen}>
                            <Text style={styles.statusPillGreenText}>{order.payment_status}</Text>
                          </View>
                        </View>
                        <View style={styles.orderActions}>
                          <TouchableOpacity
                            onPress={() => handleReorder(order)}
                            style={styles.reorderBtn}
                          >
                            {reorderedId === order.id ? (
                              <>
                                <Check size={13} color={COLORS.fresh[700]} />
                                <Text style={styles.reorderText}>Added to Cart!</Text>
                              </>
                            ) : (
                              <Text style={styles.reorderText}>Re-order All</Text>
                            )}
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => navigation.navigate("Refunds", { orderId: order.id })}
                            style={styles.helpBtn}
                          >
                            <Text style={styles.helpText}>Need Help?</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </View>
        ) : activeTab === "addresses" ? (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Saved Addresses ({addresses.length})</Text>
              <TouchableOpacity onPress={openNewAddress} style={styles.addSmallBtn}>
                <Plus size={14} color={COLORS.white} />
                <Text style={styles.addSmallText}>Add</Text>
              </TouchableOpacity>
            </View>

            {addresses.length === 0 ? (
              <Text style={styles.mutedText}>No saved addresses yet. Tap Add to save one.</Text>
            ) : (
              <View style={{ gap: 10 }}>
                {addresses.map((a) => (
                  <View
                    key={a.id}
                    style={[styles.addrCard, a.is_default && styles.addrCardDefault]}
                  >
                    <View style={styles.addrTop}>
                      <View style={styles.addrBadge}>
                        <Text style={styles.addrBadgeText}>
                          {a.label} {a.is_default ? "(Default)" : ""}
                        </Text>
                      </View>
                      <View style={styles.addrActions}>
                        {!a.is_default ? (
                          <TouchableOpacity onPress={() => handleSetDefault(a.id)}>
                            <Text style={styles.setDefText}>Set Default</Text>
                          </TouchableOpacity>
                        ) : null}
                        <TouchableOpacity onPress={() => openEditAddress(a)}>
                          <Edit3 size={15} color={COLORS.slate[500]} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => handleDeleteAddress(a.id)}>
                          <Trash2 size={15} color={COLORS.rose[600]} />
                        </TouchableOpacity>
                      </View>
                    </View>
                    <Text style={styles.addrName}>{a.full_name}</Text>
                    <Text style={styles.addrLine}>
                      {a.address}
                      {a.apartment ? `, ${a.apartment}` : ""}
                    </Text>
                    <Text style={styles.addrSub}>
                      {a.city}, {a.state} {a.zip_code} • {a.phone}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        ) : activeTab === "payments" ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Payment History ({orders.length})</Text>
            {orders.length === 0 ? (
              <Text style={styles.mutedText}>No payment transactions recorded yet.</Text>
            ) : (
              <View style={{ gap: 12 }}>
                {orders.map((o) => (
                  <View key={o.id} style={styles.payRow}>
                    <View style={styles.payIcon}>
                      <CreditCard size={16} color={COLORS.slate[600]} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.payTitle}>
                        Order #{o.order_number} • {(o.payment_method || "card").toUpperCase()}
                      </Text>
                      <Text style={styles.paySub}>
                        {new Date(o.created_at).toLocaleDateString()}
                        {o.coupon_code ? ` • Promo: ${o.coupon_code}` : ""}
                      </Text>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={styles.payAmt}>{formatPrice(Number(o.total_amount))}</Text>
                      <View style={styles.statusPillGreen}>
                        <Text style={styles.statusPillGreenText}>{o.payment_status}</Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        ) : activeTab === "wishlist" ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>My Favorites ({wishlist.length})</Text>
            {wishlist.length === 0 ? (
              <Text style={styles.mutedText}>
                Your favorites list is empty. Tap the heart on any product to save it here.
              </Text>
            ) : (
              <View style={{ gap: 10 }}>
                {wishlist.map((w) =>
                  w.product ? (
                    <View key={w.id} style={styles.wishRow}>
                      <Image source={{ uri: w.product.image }} style={styles.wishImg} />
                      <TouchableOpacity
                        style={{ flex: 1 }}
                        onPress={() =>
                          navigation.navigate("ProductDetail", { productId: w.product!.id })
                        }
                      >
                        <Text style={styles.wishName} numberOfLines={1}>
                          {w.product.name}
                        </Text>
                        <Text style={styles.wishStore}>{w.product.storeName}</Text>
                        <Text style={styles.wishPrice}>{formatPrice(w.product.price)}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() =>
                          w.product &&
                          addItem({
                            id: w.product.id,
                            name: w.product.name,
                            price: w.product.price,
                            unit: w.product.unit,
                            image: w.product.image,
                            storeId: w.product.storeId,
                            storeName: w.product.storeName,
                            stock: w.product.stock,
                            organic: w.product.organic,
                            quantity: 1,
                          })
                        }
                        style={styles.wishAddBtn}
                      >
                        <ShoppingBasket size={16} color={COLORS.fresh[700]} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleRemoveWishlist(w.product_id)}>
                        <Trash2 size={16} color={COLORS.slate[400]} />
                      </TouchableOpacity>
                    </View>
                  ) : null
                )}
              </View>
            )}
          </View>
        ) : activeTab === "reviews" ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>My Product Reviews ({reviews.length})</Text>
            {reviews.length === 0 ? (
              <Text style={styles.mutedText}>You haven&apos;t written any product reviews yet.</Text>
            ) : (
              <View style={{ gap: 12 }}>
                {reviews.map((rev) => (
                  <View key={rev.id} style={styles.revRow}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={styles.revProd}>{rev.products?.name || "Product"}</Text>
                      <View style={{ flexDirection: "row", gap: 2 }}>
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            size={12}
                            color={s <= rev.rating ? COLORS.amber[400] : COLORS.slate[200]}
                            fill={s <= rev.rating ? COLORS.amber[400] : "transparent"}
                          />
                        ))}
                      </View>
                      <Text style={styles.revComment}>{rev.comment}</Text>
                    </View>
                    <TouchableOpacity onPress={() => handleDeleteReview(rev.id)}>
                      <Trash2 size={16} color={COLORS.slate[400]} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>
        ) : (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Notifications ({notifications.length})</Text>
              {unreadCount > 0 ? (
                <TouchableOpacity onPress={() => handleMarkRead()} style={styles.markAllBtn}>
                  <CheckCheck size={14} color={COLORS.fresh[600]} />
                  <Text style={styles.markAllText}>Mark All Read</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            {notifications.length === 0 ? (
              <Text style={styles.mutedText}>No notifications yet.</Text>
            ) : (
              <View style={{ gap: 10 }}>
                {notifications.map((n) => (
                  <TouchableOpacity
                    key={n.id}
                    onPress={() => !n.is_read && handleMarkRead(n.id)}
                    style={[styles.notifItem, !n.is_read && styles.notifUnread]}
                  >
                    <View style={styles.notifTop}>
                      <Text style={styles.notifTitle}>{n.title}</Text>
                      {!n.is_read ? <View style={styles.unreadDot} /> : null}
                    </View>
                    <Text style={styles.notifMsg}>{n.message}</Text>
                    <Text style={styles.notifDate}>
                      {new Date(n.created_at).toLocaleString()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
            )}
          </AnimatedReveal>
        )}
      </ScrollView>

      {/* Add / Edit Address Draggable Bottom Sheet */}
      <DraggableBottomSheet
        visible={addrModalOpen}
        onClose={() => setAddrModalOpen(false)}
      >
        <View style={{ gap: 14 }}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {editingAddrId ? "Edit Address" : "New Delivery Address"}
            </Text>
            <TouchableOpacity onPress={() => setAddrModalOpen(false)}>
              <X size={20} color={COLORS.slate[500]} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={() => {
              setAddrModalOpen(false);
              setTimeout(() => setMapPickerOpen(true), 240);
            }}
            activeOpacity={0.85}
            style={styles.mapPickBtn}
          >
            <Map size={16} color={COLORS.fresh[700]} />
            <Text style={styles.mapPickText}>Pick Location on OpenStreetMap</Text>
            <ArrowRight size={14} color={COLORS.fresh[700]} />
          </TouchableOpacity>

          <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
            <View style={{ gap: 10 }}>
              <TextInput
                value={addrForm.label}
                onChangeText={(t) => setAddrForm({ ...addrForm, label: t })}
                placeholder="Label (Home, Work)"
                placeholderTextColor={COLORS.slate[400]}
                style={styles.input}
              />
              <TextInput
                value={addrForm.fullName}
                onChangeText={(t) => setAddrForm({ ...addrForm, fullName: t })}
                placeholder="Recipient Full Name"
                placeholderTextColor={COLORS.slate[400]}
                style={styles.input}
              />
              <TextInput
                value={addrForm.phone}
                onChangeText={(t) => setAddrForm({ ...addrForm, phone: t })}
                placeholder="Phone Number"
                placeholderTextColor={COLORS.slate[400]}
                style={styles.input}
              />
              <TextInput
                value={addrForm.address}
                onChangeText={(t) => setAddrForm({ ...addrForm, address: t })}
                placeholder="Street Address *"
                placeholderTextColor={COLORS.slate[400]}
                style={styles.input}
              />
              <TextInput
                value={addrForm.apartment}
                onChangeText={(t) => setAddrForm({ ...addrForm, apartment: t })}
                placeholder="Apt / Suite (Optional)"
                placeholderTextColor={COLORS.slate[400]}
                style={styles.input}
              />
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput
                  value={addrForm.city}
                  onChangeText={(t) => setAddrForm({ ...addrForm, city: t })}
                  placeholder="City *"
                  placeholderTextColor={COLORS.slate[400]}
                  style={[styles.input, { flex: 1 }]}
                />
                <TextInput
                  value={addrForm.state}
                  onChangeText={(t) => setAddrForm({ ...addrForm, state: t })}
                  placeholder="State *"
                  placeholderTextColor={COLORS.slate[400]}
                  style={[styles.input, { flex: 1 }]}
                />
              </View>
              <TextInput
                value={addrForm.zipCode}
                onChangeText={(t) => setAddrForm({ ...addrForm, zipCode: t })}
                placeholder="ZIP Code *"
                placeholderTextColor={COLORS.slate[400]}
                style={styles.input}
              />
              <TextInput
                value={addrForm.instructions}
                onChangeText={(t) => setAddrForm({ ...addrForm, instructions: t })}
                placeholder="Delivery Instructions (Optional)"
                placeholderTextColor={COLORS.slate[400]}
                style={styles.input}
              />
            </View>
          </ScrollView>

          <TouchableOpacity
            onPress={handleSaveAddress}
            disabled={savingAddr}
            style={styles.saveAddrBtn}
          >
            <Text style={styles.saveAddrText}>
              {savingAddr ? "Saving..." : "Save Delivery Address"}
            </Text>
          </TouchableOpacity>
        </View>
      </DraggableBottomSheet>

      <LocationPickerModal
        visible={mapPickerOpen}
        onClose={() => {
          setMapPickerOpen(false);
          setTimeout(() => setAddrModalOpen(true), 220);
        }}
        onConfirm={(loc: PickedLocation) => {
          setAddrForm((prev) => ({
            ...prev,
            address: loc.address,
            city: loc.city || prev.city,
            state: loc.state || prev.state,
            zipCode: loc.zipCode || prev.zipCode,
          }));
        }}
      />

      <CustomerLiveTrackModal
        visible={Boolean(liveTrackOrder)}
        orderId={liveTrackOrder?.id || null}
        orderNumber={liveTrackOrder?.orderNumber || ""}
        onClose={() => setLiveTrackOrder(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  guestSafe: {
    flex: 1,
    backgroundColor: COLORS.slate[50],
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 10,
  },
  guestTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 22,
    color: COLORS.slate[900],
  },
  guestSub: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.slate[500],
    textAlign: "center",
  },
  guestBtn: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.fresh[600],
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: RADII.lg,
    ...SHADOWS.fresh,
  },
  guestBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.white,
  },
  profileHeader: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate[100],
    gap: 12,
  },
  profileTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.fresh[600],
    alignItems: "center",
    justifyContent: "center",
    ...SHADOWS.fresh,
  },
  avatarText: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.white,
  },
  userName: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.slate[900],
  },
  userEmail: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.slate[500],
  },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  memberBadge: {
    backgroundColor: COLORS.fresh[100],
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.full,
  },
  memberBadgeText: {
    fontFamily: FONTS.extrabold,
    fontSize: 9,
    color: COLORS.fresh[700],
  },
  orderCountText: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.slate[500],
  },
  logoutBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.rose[50],
    alignItems: "center",
    justifyContent: "center",
  },
  guaranteeCta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.harvest[50],
    borderWidth: 1,
    borderColor: COLORS.harvest[200],
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  guaranteeCtaText: {
    flex: 1,
    marginLeft: 8,
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.harvest[800],
  },
  tabsScroll: {
    gap: 7,
    paddingRight: 8,
  },
  tabBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.full,
    backgroundColor: COLORS.slate[100],
  },
  tabBtnActive: {
    backgroundColor: COLORS.fresh[600],
  },
  tabLabel: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.slate[600],
  },
  tabLabelActive: {
    color: COLORS.white,
  },
  badge: {
    backgroundColor: COLORS.rose[500],
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 8,
  },
  badgeText: {
    fontFamily: FONTS.extrabold,
    fontSize: 9,
    color: COLORS.white,
  },
  content: {
    flexGrow: 1,
    backgroundColor: COLORS.slate[50],
    padding: 16,
    paddingBottom: 34,
  },
  centerCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xxl,
    padding: 32,
    alignItems: "center",
    gap: 10,
  },
  mutedText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.slate[500],
    textAlign: "center",
    paddingVertical: 12,
  },
  trackingCard: {
    backgroundColor: COLORS.emerald[950],
    borderRadius: RADII.xxl,
    padding: 18,
    gap: 14,
    ...SHADOWS.dark,
  },
  trackingTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.1)",
  },
  liveRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.emerald[400],
  },
  liveTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 10.5,
    color: COLORS.emerald[400],
    letterSpacing: 0.7,
  },
  trackingOrderNum: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.slate[300],
  },
  trackingStats: {
    flexDirection: "row",
    gap: 12,
  },
  trackLabel: {
    fontFamily: FONTS.regular,
    fontSize: 10.5,
    color: COLORS.slate[400],
  },
  trackVal: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.white,
    marginTop: 2,
  },
  tempBox: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: RADII.md,
    padding: 10,
  },
  tempVal: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.emerald[300],
    marginTop: 2,
  },
  progressLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  stepText: {
    fontFamily: FONTS.semibold,
    fontSize: 10,
    color: COLORS.slate[300],
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.2)",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
    backgroundColor: COLORS.emerald[400],
  },
  trackMapBtn: {
    marginTop: 12,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#F59E0B",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  trackMapBtnText: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: "#052E16",
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xxl,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    padding: 18,
    gap: 14,
    ...SHADOWS.card,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.slate[900],
  },
  orderItem: {
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
    paddingTop: 12,
    gap: 6,
  },
  orderRowTop: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  orderNum: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.slate[900],
  },
  orderTotal: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.slate[900],
  },
  orderMeta: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.slate[500],
  },
  orderPills: {
    flexDirection: "row",
    gap: 6,
  },
  statusPillGrey: {
    backgroundColor: COLORS.slate[100],
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.full,
  },
  statusPillGreyText: {
    fontFamily: FONTS.extrabold,
    fontSize: 9.5,
    color: COLORS.slate[700],
    textTransform: "uppercase",
  },
  statusPillGreen: {
    backgroundColor: COLORS.emerald[50],
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.full,
  },
  statusPillGreenText: {
    fontFamily: FONTS.extrabold,
    fontSize: 9.5,
    color: COLORS.emerald[700],
    textTransform: "uppercase",
  },
  orderActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 4,
  },
  reorderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.slate[100],
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.md,
  },
  reorderText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.slate[800],
  },
  helpBtn: {
    paddingVertical: 7,
  },
  helpText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.harvest[700],
  },
  addSmallBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.fresh[600],
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.md,
  },
  addSmallText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.white,
  },
  addrCard: {
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    borderRadius: RADII.lg,
    padding: 13,
    gap: 4,
  },
  addrCardDefault: {
    borderColor: COLORS.fresh[600],
    borderWidth: 1.5,
    backgroundColor: COLORS.fresh[50],
  },
  addrTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  addrBadge: {
    backgroundColor: COLORS.fresh[600],
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  addrBadgeText: {
    fontFamily: FONTS.extrabold,
    fontSize: 9.5,
    color: COLORS.white,
    textTransform: "uppercase",
  },
  addrActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  setDefText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.fresh[700],
  },
  addrName: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.slate[700],
    marginTop: 4,
  },
  addrLine: {
    fontFamily: FONTS.extrabold,
    fontSize: 13.5,
    color: COLORS.slate[900],
  },
  addrSub: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.slate[500],
  },
  payRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
    paddingTop: 11,
  },
  payIcon: {
    width: 36,
    height: 36,
    borderRadius: RADII.md,
    backgroundColor: COLORS.slate[100],
    alignItems: "center",
    justifyContent: "center",
  },
  payTitle: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.slate[900],
  },
  paySub: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.slate[500],
  },
  payAmt: {
    fontFamily: FONTS.extrabold,
    fontSize: 13.5,
    color: COLORS.slate[900],
    marginBottom: 2,
  },
  wishRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    borderRadius: RADII.lg,
    padding: 10,
  },
  wishImg: {
    width: 52,
    height: 52,
    borderRadius: RADII.md,
    backgroundColor: COLORS.slate[100],
  },
  wishName: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.slate[900],
  },
  wishStore: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.slate[500],
  },
  wishPrice: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.fresh[700],
    marginTop: 2,
  },
  wishAddBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.md,
    backgroundColor: COLORS.fresh[50],
    alignItems: "center",
    justifyContent: "center",
  },
  revRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
    paddingTop: 12,
  },
  revProd: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.fresh[700],
  },
  revComment: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.slate[600],
  },
  markAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  markAllText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.fresh[600],
  },
  notifItem: {
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    borderRadius: RADII.lg,
    padding: 12,
    gap: 4,
  },
  notifUnread: {
    backgroundColor: COLORS.fresh[50],
    borderColor: COLORS.fresh[200],
  },
  notifTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  notifTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.slate[900],
    flex: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.fresh[600],
  },
  notifMsg: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.slate[600],
    lineHeight: 17,
  },
  notifDate: {
    fontFamily: FONTS.regular,
    fontSize: 10.5,
    color: COLORS.slate[400],
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADII.xxl,
    borderTopRightRadius: RADII.xxl,
    padding: 20,
    paddingBottom: 28,
    gap: 14,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 17,
    color: COLORS.slate[900],
  },
  mapPickBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.fresh[50],
    borderWidth: 1,
    borderColor: COLORS.fresh[200],
    borderRadius: RADII.md,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 8,
  },
  mapPickText: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.fresh[800],
  },
  input: {
    backgroundColor: COLORS.slate[50],
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    height: 44,
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.slate[900],
  },
  saveAddrBtn: {
    backgroundColor: COLORS.fresh[600],
    height: 48,
    borderRadius: RADII.lg,
    alignItems: "center",
    justifyContent: "center",
    ...SHADOWS.fresh,
  },
  saveAddrText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.white,
  },
});
