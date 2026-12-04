import { NextRequest, NextResponse } from "next/server";
import { createMultiVendorOrder } from "@/lib/actions/orders";
import { stripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { isStripeConfigured, markOrderPaid } from "@/lib/server/orderHelpers";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function resolveRequestOrigin(req: NextRequest): string {
  const originHeader = req.headers.get("origin");
  if (originHeader && originHeader.startsWith("http")) {
    return originHeader;
  }
  const host = req.headers.get("host") || "localhost:3000";
  const isLocalHost =
    host.startsWith("localhost") ||
    host.startsWith("127.") ||
    host.startsWith("192.168.") ||
    host.startsWith("10.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host);
  return `${isLocalHost ? "http" : "https"}://${host}`;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const orderResult = await createMultiVendorOrder({
      customerId: body.customerId,
      couponCode: body.couponCode,
      paymentMethod: body.paymentMethod === "cod" ? "cod" : "card",
      deliveryFeeOverride: body.deliveryFeeOverride,
      shippingAddress: body.shippingAddress,
      deliveryWindow: body.deliveryWindow || "30-Min Rapid Express",
      deliveryInstructions: body.deliveryInstructions || "",
      tipAmount: Number(body.tipAmount || 0),
      items: body.items || [],
    });

    if (!orderResult.success || !orderResult.orderId) {
      return NextResponse.json(
        { success: false, error: orderResult.error || "Failed to create order." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const { orderId, orderNumber, total } = orderResult;
    const adminSupabase = createAdminClient();
    const origin = resolveRequestOrigin(req);

    // Cash on Delivery path
    if (body.paymentMethod === "cod") {
      const now = new Date().toISOString();
      await adminSupabase
        .from("orders")
        .update({
          payment_method: "cod",
          payment_status: "pending",
          order_status: "preparing",
          updated_at: now,
        })
        .eq("id", orderId);

      await adminSupabase
        .from("vendor_orders")
        .update({ status: "accepted", updated_at: now })
        .eq("order_id", orderId)
        .eq("status", "pending");

      return NextResponse.json(
        {
          success: true,
          orderId,
          orderNumber,
          total,
          mode: "cod",
        },
        { headers: CORS_HEADERS }
      );
    }

    // Test mode when Stripe is not configured
    if (!isStripeConfigured()) {
      const mockSessionId = `cs_mobile_mock_${Date.now()}`;
      await adminSupabase
        .from("orders")
        .update({
          stripe_checkout_session_id: mockSessionId,
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId);

      await markOrderPaid(adminSupabase, orderId, `pi_mobile_mock_${Date.now()}`);

      return NextResponse.json(
        {
          success: true,
          orderId,
          orderNumber,
          total,
          mode: "test",
        },
        { headers: CORS_HEADERS }
      );
    }

    // Real Stripe Checkout Session for Mobile WebBrowser
    const line_items = (body.items || []).map((item: any) => ({
      price_data: {
        currency: "usd",
        product_data: {
          name: item.name,
          description: `Store: ${item.storeName || "FreshMart Grocer"} (${item.unit})`,
          images: item.image ? [item.image] : undefined,
        },
        unit_amount: Math.round(Number(item.price) * 100),
      },
      quantity: Number(item.quantity || 1),
    }));

    const session = await stripe.checkout.sessions.create({
      line_items,
      mode: "payment",
      customer_email: body.customerEmail || undefined,
      success_url: `${origin}/order-success?session_id={CHECKOUT_SESSION_ID}&order_id=${orderId}&orderNumber=${orderNumber}`,
      cancel_url: `${origin}/checkout?canceled=true&order_id=${orderId}`,
      metadata: {
        orderId,
        orderNumber: orderNumber || "",
        source: "mobile_app",
      },
    });

    await adminSupabase
      .from("orders")
      .update({
        stripe_checkout_session_id: session.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", orderId);

    return NextResponse.json(
      {
        success: true,
        orderId,
        orderNumber,
        total,
        checkoutUrl: session.url,
        sessionId: session.id,
        mode: "card",
      },
      { headers: CORS_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Mobile order creation failed." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
