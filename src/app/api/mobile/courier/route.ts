import { NextRequest, NextResponse } from "next/server";
import {
  acceptAvailableDelivery,
  getCourierDashboardData,
  getCourierEarningsData,
  getCourierLayoutData,
  getCourierLiveRouteData,
  getCourierProfileData,
  getDeliveryLiveTracking,
  logDeliveryTemperature,
  markCourierNotificationsRead,
  requestCourierCashout,
  saveCourierBankAccount,
  setupCourierStripeConnect,
  toggleCourierOnlineStatus,
  toggleManifestItem,
  updateCourierLocation,
  updateCourierProfile,
  updateDeliveryStatus,
} from "@/lib/actions/courier";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const courierId = searchParams.get("courierId") || "";
    const view = searchParams.get("view") || "dashboard";

    if (view === "track") {
      const deliveryId = searchParams.get("deliveryId") || undefined;
      const orderId = searchParams.get("orderId") || undefined;
      const res = await getDeliveryLiveTracking({ deliveryId, orderId });
      return NextResponse.json(res, { status: res.success ? 200 : 404, headers: CORS_HEADERS });
    }

    if (!courierId) {
      return NextResponse.json(
        { success: false, error: "Missing courierId parameter." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    switch (view) {
      case "layout": {
        const res = await getCourierLayoutData(courierId);
        return NextResponse.json(res, { status: res.success ? 200 : 400, headers: CORS_HEADERS });
      }
      case "dashboard": {
        const [dash, layout] = await Promise.all([
          getCourierDashboardData(courierId),
          getCourierLayoutData(courierId),
        ]);
        return NextResponse.json(
          {
            ...dash,
            profile: layout.profile,
            notifications: layout.notifications || [],
          },
          { status: dash.success ? 200 : 400, headers: CORS_HEADERS }
        );
      }
      case "route": {
        const res = await getCourierLiveRouteData(courierId);
        return NextResponse.json(res, { status: res.success ? 200 : 400, headers: CORS_HEADERS });
      }
      case "earnings": {
        const res = await getCourierEarningsData(courierId);
        return NextResponse.json(res, { status: res.success ? 200 : 400, headers: CORS_HEADERS });
      }
      case "profile": {
        const [prof, layout] = await Promise.all([
          getCourierProfileData(courierId),
          getCourierLayoutData(courierId),
        ]);
        return NextResponse.json(
          {
            ...prof,
            notifications: layout.notifications || [],
          },
          { status: prof.success ? 200 : 400, headers: CORS_HEADERS }
        );
      }
      default:
        return NextResponse.json(
          { success: false, error: `Unknown view: ${view}` },
          { status: 400, headers: CORS_HEADERS }
        );
    }
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Server error" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, courierId } = body || {};

    if (!courierId || !action) {
      return NextResponse.json(
        { success: false, error: "Missing courierId or action." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    switch (action) {
      case "toggle_online": {
        const res = await toggleCourierOnlineStatus(courierId, Boolean(body.isOnline));
        return NextResponse.json(res, { status: res.success ? 200 : 400, headers: CORS_HEADERS });
      }
      case "accept": {
        const res = await acceptAvailableDelivery(courierId, String(body.vendorOrderId || ""));
        return NextResponse.json(res, { status: res.success ? 200 : 400, headers: CORS_HEADERS });
      }
      case "update_status": {
        const res = await updateDeliveryStatus(
          courierId,
          String(body.deliveryId || ""),
          body.nextStatus,
          {
            bagTempCelsius:
              body.bagTempCelsius !== undefined ? Number(body.bagTempCelsius) : undefined,
            proofNote: body.proofNote !== undefined ? String(body.proofNote) : undefined,
          }
        );
        return NextResponse.json(res, { status: res.success ? 200 : 400, headers: CORS_HEADERS });
      }
      case "toggle_item": {
        const res = await toggleManifestItem(
          courierId,
          String(body.deliveryId || ""),
          String(body.orderItemId || "")
        );
        return NextResponse.json(res, { status: res.success ? 200 : 400, headers: CORS_HEADERS });
      }
      case "log_temp": {
        const res = await logDeliveryTemperature(
          courierId,
          String(body.deliveryId || ""),
          Number(body.tempCelsius),
          body.note ? String(body.note) : undefined
        );
        return NextResponse.json(res, { status: res.success ? 200 : 400, headers: CORS_HEADERS });
      }
      case "save_bank_account": {
        const res = await saveCourierBankAccount(courierId, {
          accountHolder: String(body.accountHolder || ""),
          bankName: String(body.bankName || ""),
          routingNumber: String(body.routingNumber || ""),
          accountNumber: String(body.accountNumber || ""),
        });
        return NextResponse.json(res, { status: res.success ? 200 : 400, headers: CORS_HEADERS });
      }
      case "setup_stripe": {
        const origin = req.headers.get("origin") || new URL(req.url).origin;
        const res = await setupCourierStripeConnect(
          courierId,
          body.returnUrl ? String(body.returnUrl) : origin
        );
        return NextResponse.json(res, { status: res.success ? 200 : 400, headers: CORS_HEADERS });
      }
      case "cashout": {
        const method =
          body.payoutMethod === "stripe_instant" ? "stripe_instant" : "stripe_standard";
        const res = await requestCourierCashout(courierId, method);
        return NextResponse.json(res, { status: res.success ? 200 : 400, headers: CORS_HEADERS });
      }
      case "update_profile": {
        const res = await updateCourierProfile(courierId, {
          fullName: String(body.fullName || ""),
          phone: String(body.phone || ""),
          vehicle: String(body.vehicle || ""),
          equipment: String(body.equipment || ""),
        });
        return NextResponse.json(res, { status: res.success ? 200 : 400, headers: CORS_HEADERS });
      }
      case "mark_notifications_read": {
        const res = await markCourierNotificationsRead(courierId);
        return NextResponse.json(res, { status: res.success ? 200 : 400, headers: CORS_HEADERS });
      }
      case "update_location": {
        const res = await updateCourierLocation(courierId, {
          deliveryId: body.deliveryId ? String(body.deliveryId) : undefined,
          lat: Number(body.lat),
          lng: Number(body.lng),
          heading: body.heading !== undefined ? Number(body.heading) : undefined,
          speedKmh: body.speedKmh !== undefined ? Number(body.speedKmh) : undefined,
        });
        return NextResponse.json(res, { status: res.success ? 200 : 400, headers: CORS_HEADERS });
      }
      default:
        return NextResponse.json(
          { success: false, error: `Unknown action: ${action}` },
          { status: 400, headers: CORS_HEADERS }
        );
    }
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Server error" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
