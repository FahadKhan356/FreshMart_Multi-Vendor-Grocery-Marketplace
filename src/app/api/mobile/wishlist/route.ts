import { NextRequest, NextResponse } from "next/server";
import { toggleWishlistAction } from "@/lib/actions/customer";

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
    const userId = String(body?.userId || "");
    const productId = String(body?.productId || "");
    if (!userId || !productId) {
      return NextResponse.json(
        { success: false, error: "Missing userId or productId." },
        { status: 400, headers: CORS_HEADERS }
      );
    }
    const res = await toggleWishlistAction(userId, productId);
    return NextResponse.json(res, { status: res.success ? 200 : 400, headers: CORS_HEADERS });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to toggle favorite." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
