import { NextRequest, NextResponse } from "next/server";
import { syncOrderPaymentFromStripeSession } from "@/lib/actions/orders";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sessionId = String(body?.sessionId || "");
    if (!sessionId) {
      return NextResponse.json(
        { success: false, error: "Missing sessionId" },
        { status: 400, headers: CORS_HEADERS }
      );
    }
    const result = await syncOrderPaymentFromStripeSession(sessionId);
    return NextResponse.json({ success: true, result }, { headers: CORS_HEADERS });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Sync failed" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
