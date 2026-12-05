import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Share,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import * as Haptics from "expo-haptics";
import {
  ArrowLeft,
  Heart,
  Share2,
  Leaf,
  Star,
  ChevronRight,
  Minus,
  Plus,
  ShoppingBasket,
  Check,
  MessageSquare,
  AlertCircle,
} from "lucide-react-native";
import { Product, ProductReview, RootStackParamList } from "../types";
import { COLORS, FONTS, RADII, SHADOWS } from "../theme/theme";
import { ProductCard } from "../components/ProductCard";
import {
  getCustomerWishlistIds,
  getLiveProductById,
  getLiveProducts,
  getProductReviews,
  getStoreSlugById,
  submitReviewMobile,
  toggleWishlistMobile,
} from "../lib/dataService";
import { useAuthStore } from "../store/authStore";
import { useCartStore } from "../store/cartStore";
import { formatPrice } from "../utils/format";

type Props = NativeStackScreenProps<RootStackParamList, "ProductDetail">;

export function ProductDetailScreen({ navigation, route }: Props) {
  const { productId } = route.params;
  const { user } = useAuthStore();
  const addItem = useCartStore((s) => s.addItem);

  const [product, setProduct] = useState<Product | null>(null);
  const [storeSlug, setStoreSlug] = useState<string | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [wishlisted, setWishlisted] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [qty, setQty] = useState(1);
  const [addedAnim, setAddedAnim] = useState(false);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [prod, allProds, revs] = await Promise.all([
          getLiveProductById(productId),
          getLiveProducts(),
          getProductReviews(productId),
        ]);
        if (prod) {
          setProduct(prod);
          const slug = await getStoreSlugById(prod.storeId);
          setStoreSlug(slug);
        }
        setRelatedProducts(allProds.filter((p) => p.id !== productId).slice(0, 4));
        setReviews(revs);
        if (user?.id) {
          const ids = await getCustomerWishlistIds(user.id);
          setWishlistIds(ids);
          setWishlisted(ids.includes(productId));
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [productId, user?.id]);

  const handleAddToCart = () => {
    if (!product || product.stock <= 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    addItem({
      id: product.id,
      name: product.name,
      price: product.price,
      originalPrice: product.originalPrice,
      unit: product.unit,
      image: product.image,
      storeId: product.storeId,
      storeName: product.storeName,
      stock: product.stock,
      organic: product.organic,
      quantity: qty,
    });
    setAddedAnim(true);
    setTimeout(() => setAddedAnim(false), 1200);
  };

  const handleToggleWishlist = async () => {
    if (!product || !user?.id) return;
    Haptics.selectionAsync().catch(() => {});
    const next = !wishlisted;
    setWishlisted(next);
    const res = await toggleWishlistMobile(user.id, product.id);
    if (res.success && typeof res.wishlisted === "boolean") {
      setWishlisted(res.wishlisted);
    } else {
      setWishlisted(!next);
    }
  };

  const handleShare = async () => {
    if (!product) return;
    try {
      await Share.share({
        message: `Check out ${product.name} (${formatPrice(product.price)} / ${product.unit}) from ${product.storeName} on FreshMart Organic Direct!`,
      });
    } catch {}
  };

  const handlePostReview = async () => {
    if (!product || !user?.id) return;
    setSubmittingReview(true);
    setReviewFeedback(null);
    const res = await submitReviewMobile({
      userId: user.id,
      reviewerName: user.fullName,
      productId: product.id,
      rating: reviewRating,
      comment: reviewComment,
    });
    if (res.success && res.review) {
      setReviews((prev) => [
        res.review!,
        ...prev.filter((r) => r.id !== res.review!.id && r.user_id !== user.id),
      ]);
      setReviewComment("");
      setReviewRating(5);
      setReviewFeedback({
        type: "success",
        text: res.updated
          ? "Your existing review for this product has been updated!"
          : "Thank you! Your review has been published.",
      });
    } else {
      setReviewFeedback({ type: "error", text: res.error || "Could not post review." });
    }
    setSubmittingReview(false);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centerSafe}>
        <ActivityIndicator size="large" color={COLORS.fresh[600]} />
        <Text style={styles.loadingText}>Loading product details...</Text>
      </SafeAreaView>
    );
  }

  if (!product) {
    return (
      <SafeAreaView style={styles.centerSafe}>
        <Text style={styles.notFound}>Product Not Found</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backCta}>
          <Text style={styles.backCtaText}>Back to Catalog</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Full-Width Square Image */}
        <View style={styles.imageWrap}>
          <Image source={{ uri: product.image }} style={styles.image} />

          <SafeAreaView edges={["top"]} style={styles.floatingBar}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.circleBtn}>
              <ArrowLeft size={20} color={COLORS.slate[900]} />
            </TouchableOpacity>

            <View style={styles.rightBtns}>
              <TouchableOpacity
                onPress={handleToggleWishlist}
                style={[styles.circleBtn, wishlisted && styles.heartActive]}
              >
                <Heart
                  size={19}
                  color={wishlisted ? COLORS.rose[500] : COLORS.slate[700]}
                  fill={wishlisted ? COLORS.rose[500] : "transparent"}
                />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleShare} style={styles.circleBtn}>
                <Share2 size={18} color={COLORS.slate[700]} />
              </TouchableOpacity>
            </View>
          </SafeAreaView>

          {product.organic ? (
            <View style={styles.organicBadge}>
              <Leaf size={13} color={COLORS.white} />
              <Text style={styles.organicBadgeText}>100% Certified Organic</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.body}>
          {/* Main Info Card */}
          <View style={styles.card}>
            <View style={styles.storeRow}>
              <TouchableOpacity
                onPress={() => {
                  if (storeSlug) {
                    navigation.navigate("StoreDetail", { slug: storeSlug });
                  }
                }}
                style={styles.storeLink}
              >
                <Text style={styles.storeLinkText}>Sold by {product.storeName}</Text>
                <ChevronRight size={14} color={COLORS.fresh[700]} />
              </TouchableOpacity>

              <View style={styles.ratingBadge}>
                <Star size={13} color={COLORS.amber[500]} fill={COLORS.amber[400]} />
                <Text style={styles.ratingVal}>{product.rating}</Text>
                <Text style={styles.ratingCount}>({reviews.length || product.reviewsCount})</Text>
              </View>
            </View>

            <Text style={styles.title}>{product.name}</Text>

            <View style={styles.priceRow}>
              <Text style={styles.price}>{formatPrice(product.price)}</Text>
              {product.originalPrice ? (
                <Text style={styles.originalPrice}>{formatPrice(product.originalPrice)}</Text>
              ) : null}
              {product.discountBadge ? (
                <View style={styles.discountPill}>
                  <Text style={styles.discountText}>{product.discountBadge}</Text>
                </View>
              ) : null}
            </View>

            <Text style={styles.desc}>{product.description}</Text>

            {/* Farm Origin & Freshness Box */}
            <View style={styles.originCard}>
              <View style={styles.originRow}>
                <Text style={styles.originLabel}>Unit / Pack Size</Text>
                <Text style={styles.originVal}>{product.unit}</Text>
              </View>
              <View style={styles.originRow}>
                <Text style={styles.originLabel}>Stock Availability</Text>
                <Text
                  style={[
                    styles.originVal,
                    { color: product.stock > 0 ? COLORS.emerald[700] : COLORS.rose[600] },
                  ]}
                >
                  {product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}
                </Text>
              </View>
              <View style={styles.originRow}>
                <Text style={styles.originLabel}>Farm Origin</Text>
                <Text style={styles.originVal}>{product.origin}</Text>
              </View>
              {product.harvestDate ? (
                <View style={styles.originRow}>
                  <Text style={styles.originLabel}>Harvest Date</Text>
                  <Text style={[styles.originVal, { color: COLORS.emerald[700] }]}>
                    {product.harvestDate}
                  </Text>
                </View>
              ) : null}
              {product.expiryDate ? (
                <View style={styles.originRow}>
                  <Text style={styles.originLabel}>Peak Freshness Until</Text>
                  <Text style={styles.originVal}>{product.expiryDate}</Text>
                </View>
              ) : null}
            </View>

            {/* Nutritional Values */}
            {product.nutrition ? (
              <View style={{ gap: 8 }}>
                <Text style={styles.nutrTitle}>NUTRITIONAL VALUES (PER 100G)</Text>
                <View style={styles.nutrGrid}>
                  {[
                    { label: "Energy", val: product.nutrition.calories },
                    { label: "Fats", val: product.nutrition.fat },
                    { label: "Carbs", val: product.nutrition.carbs },
                    { label: "Protein", val: product.nutrition.protein },
                  ].map((n) => (
                    <View key={n.label} style={styles.nutrBox}>
                      <Text style={styles.nutrLabel}>{n.label}</Text>
                      <Text style={styles.nutrVal}>{n.val}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </View>

          {/* Write a Review Card */}
          <View style={styles.card}>
            <View style={styles.revHeader}>
              <MessageSquare size={16} color={COLORS.fresh[600]} />
              <Text style={styles.cardHeading}>Write a Customer Review</Text>
            </View>

            {reviewFeedback ? (
              <View
                style={[
                  styles.feedbackBox,
                  reviewFeedback.type === "success" ? styles.feedbackSuccess : styles.feedbackErr,
                ]}
              >
                {reviewFeedback.type === "success" ? (
                  <Check size={14} color={COLORS.emerald[700]} />
                ) : (
                  <AlertCircle size={14} color={COLORS.rose[600]} />
                )}
                <Text
                  style={[
                    styles.feedbackText,
                    {
                      color:
                        reviewFeedback.type === "success"
                          ? COLORS.emerald[800]
                          : COLORS.rose[800],
                    },
                  ]}
                >
                  {reviewFeedback.text}
                </Text>
              </View>
            ) : null}

            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setReviewRating(star)}>
                  <Star
                    size={26}
                    color={star <= reviewRating ? COLORS.amber[400] : COLORS.slate[300]}
                    fill={star <= reviewRating ? COLORS.amber[400] : "transparent"}
                  />
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              value={reviewComment}
              onChangeText={setReviewComment}
              placeholder="Share how fresh, tasty, and well-packed this item arrived..."
              placeholderTextColor={COLORS.slate[400]}
              multiline
              numberOfLines={3}
              style={styles.reviewInput}
            />

            <TouchableOpacity
              onPress={handlePostReview}
              disabled={submittingReview || !user?.id}
              style={[styles.postBtn, (submittingReview || !user?.id) && { opacity: 0.5 }]}
            >
              {submittingReview ? (
                <ActivityIndicator color={COLORS.white} size="small" />
              ) : (
                <Text style={styles.postBtnText}>Post Review</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Verified Reviews List */}
          <View style={styles.card}>
            <Text style={styles.cardHeading}>Verified Customer Reviews ({reviews.length})</Text>
            {reviews.length === 0 ? (
              <Text style={styles.noRevText}>
                No reviews yet. Be the first to review {product.name}!
              </Text>
            ) : (
              <View style={{ gap: 12 }}>
                {reviews.map((rev) => (
                  <View key={rev.id} style={styles.revItem}>
                    <View style={styles.revTop}>
                      <Text style={styles.revName}>{rev.reviewer_name}</Text>
                      <Text style={styles.revDate}>
                        {new Date(rev.created_at).toLocaleDateString()}
                      </Text>
                    </View>
                    <View style={styles.revStars}>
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
                ))}
              </View>
            )}
          </View>

          {/* Pairs Well With */}
          {relatedProducts.length > 0 ? (
            <View style={{ gap: 12 }}>
              <Text style={styles.relatedTitle}>Pairs Well With {product.name}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10 }}
              >
                {relatedProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    width={170}
                    initialWishlisted={wishlistIds.includes(p.id)}
                    onPress={() => navigation.push("ProductDetail", { productId: p.id })}
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* Sticky Bottom Buy Bar */}
      <SafeAreaView edges={["bottom"]} style={styles.bottomBar}>
        <View style={styles.stepper}>
          <TouchableOpacity
            onPress={() => setQty((q) => Math.max(1, q - 1))}
            style={styles.stepBtn}
          >
            <Minus size={16} color={COLORS.slate[700]} />
          </TouchableOpacity>
          <Text style={styles.stepQty}>{qty}</Text>
          <TouchableOpacity
            onPress={() => setQty((q) => Math.min(product.stock || 99, q + 1))}
            style={styles.stepBtn}
          >
            <Plus size={16} color={COLORS.slate[700]} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={handleAddToCart}
          disabled={product.stock <= 0}
          activeOpacity={0.9}
          style={[
            styles.buyBtn,
            addedAnim && styles.buyBtnAdded,
            product.stock <= 0 && { opacity: 0.5 },
          ]}
        >
          {addedAnim ? (
            <>
              <Check size={18} color={COLORS.white} />
              <Text style={styles.buyBtnText}>Added {qty} to Bag!</Text>
            </>
          ) : (
            <>
              <ShoppingBasket size={18} color={COLORS.white} />
              <Text style={styles.buyBtnText}>
                {product.stock <= 0
                  ? "Out of Stock"
                  : `Add to Cart • ${formatPrice(product.price * qty)}`}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.slate[50],
  },
  centerSafe: {
    flex: 1,
    backgroundColor: COLORS.slate[50],
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingText: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.slate[500],
  },
  notFound: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.slate[900],
  },
  backCta: {
    backgroundColor: COLORS.fresh[600],
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADII.md,
  },
  backCtaText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.white,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  imageWrap: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: COLORS.slate[100],
    position: "relative",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  floatingBar: {
    position: "absolute",
    top: 8,
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rightBtns: {
    flexDirection: "row",
    gap: 8,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
    ...SHADOWS.card,
  },
  heartActive: {
    backgroundColor: COLORS.rose[50],
  },
  organicBadge: {
    position: "absolute",
    bottom: 14,
    left: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.fresh[600],
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADII.full,
  },
  organicBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.white,
  },
  body: {
    padding: 16,
    gap: 16,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xxl,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    padding: 18,
    gap: 12,
    ...SHADOWS.card,
  },
  storeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  storeLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  storeLinkText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.fresh[700],
  },
  ratingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  ratingVal: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.amber[600],
  },
  ratingCount: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.slate[400],
  },
  title: {
    fontFamily: FONTS.extrabold,
    fontSize: 23,
    color: COLORS.slate[900],
    letterSpacing: -0.4,
    lineHeight: 28,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  price: {
    fontFamily: FONTS.extrabold,
    fontSize: 26,
    color: COLORS.slate[900],
  },
  originalPrice: {
    fontFamily: FONTS.regular,
    fontSize: 16,
    color: COLORS.slate[400],
    textDecorationLine: "line-through",
  },
  discountPill: {
    backgroundColor: COLORS.harvest[100],
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.full,
  },
  discountText: {
    fontFamily: FONTS.extrabold,
    fontSize: 11,
    color: COLORS.harvest[800],
  },
  desc: {
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    color: COLORS.slate[600],
    lineHeight: 20,
  },
  originCard: {
    backgroundColor: COLORS.slate[50],
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    borderRadius: RADII.lg,
    padding: 14,
    gap: 8,
  },
  originRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  originLabel: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.slate[500],
  },
  originVal: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.slate[800],
  },
  nutrTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 10.5,
    color: COLORS.slate[600],
    letterSpacing: 0.7,
  },
  nutrGrid: {
    flexDirection: "row",
    gap: 8,
  },
  nutrBox: {
    flex: 1,
    backgroundColor: COLORS.slate[100],
    borderRadius: RADII.md,
    paddingVertical: 9,
    alignItems: "center",
  },
  nutrLabel: {
    fontFamily: FONTS.medium,
    fontSize: 10,
    color: COLORS.slate[400],
  },
  nutrVal: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.slate[800],
    marginTop: 2,
  },
  revHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  cardHeading: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.slate[900],
  },
  feedbackBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  feedbackSuccess: {
    backgroundColor: COLORS.emerald[50],
    borderColor: COLORS.fresh[200],
  },
  feedbackErr: {
    backgroundColor: COLORS.rose[50],
    borderColor: COLORS.rose[200],
  },
  feedbackText: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 12,
  },
  starsRow: {
    flexDirection: "row",
    gap: 6,
  },
  reviewInput: {
    backgroundColor: COLORS.slate[50],
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    borderRadius: RADII.md,
    padding: 12,
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.slate[900],
    minHeight: 76,
    textAlignVertical: "top",
  },
  postBtn: {
    backgroundColor: COLORS.fresh[600],
    paddingVertical: 12,
    borderRadius: RADII.md,
    alignItems: "center",
  },
  postBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.white,
  },
  noRevText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.slate[500],
    textAlign: "center",
    paddingVertical: 10,
  },
  revItem: {
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
    paddingTop: 12,
    gap: 4,
  },
  revTop: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  revName: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.slate[900],
  },
  revDate: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.slate[400],
  },
  revStars: {
    flexDirection: "row",
    gap: 2,
  },
  revComment: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.slate[600],
    lineHeight: 18,
  },
  relatedTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 17,
    color: COLORS.slate[900],
  },
  bottomBar: {
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[200],
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.slate[50],
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    borderRadius: RADII.lg,
    padding: 4,
  },
  stepBtn: {
    width: 34,
    height: 36,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
  },
  stepQty: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.slate[900],
    paddingHorizontal: 10,
  },
  buyBtn: {
    flex: 1,
    height: 48,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.fresh[600],
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    ...SHADOWS.fresh,
  },
  buyBtnAdded: {
    backgroundColor: COLORS.emerald[700],
  },
  buyBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.white,
  },
});
