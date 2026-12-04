import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateCouponCode } from "@/lib/server/orderHelpers";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { code, subtotal } = body || {};
    const admin = createAdminClient();
    const result = await validateCouponCode(admin, String(code || ""), Number(subtotal || 0));
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to validate coupon.", discount: 0 },
      { status: 500 }
    );
  }
}
