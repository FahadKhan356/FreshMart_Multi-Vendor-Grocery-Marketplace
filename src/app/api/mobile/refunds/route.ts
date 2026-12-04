import { NextRequest, NextResponse } from "next/server";
import { submitRefundClaim } from "@/lib/actions/refunds";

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
    const res = await submitRefundClaim({
      customerId: body.customerId,
      orderId: body.orderId,
      vendorOrderId: body.vendorOrderId,
      storeId: body.storeId,
      reason: body.reason,
      additionalDetails: body.additionalDetails,
      imageUrl: body.imageUrl,
      items: body.items || [],
    });

    if (!res.success) {
      return NextResponse.json(res, { status: 400, headers: CORS_HEADERS });
    }
    return NextResponse.json(res, { headers: CORS_HEADERS });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to submit refund claim." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
