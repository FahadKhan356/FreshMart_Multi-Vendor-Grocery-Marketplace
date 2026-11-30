import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const roleCookie = request.cookies.get("freshmart_role")?.value;

  // 1. If hitting root "/" and user is not logged in, redirect to login page
  if (pathname === "/") {
    if (!roleCookie) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  // 2. Protect Admin routes
  if (pathname.startsWith("/admin")) {
    if (roleCookie !== "admin") {
      return NextResponse.redirect(new URL("/login?role=admin&redirect=/admin", request.url));
    }
  }

  // 3. Protect Vendor routes
  if (pathname.startsWith("/vendor")) {
    if (roleCookie !== "vendor" && roleCookie !== "admin") {
      return NextResponse.redirect(new URL("/login?role=vendor&redirect=/vendor", request.url));
    }
  }

  // 4. Protect Courier routes
  if (pathname.startsWith("/courier")) {
    if (roleCookie !== "courier" && roleCookie !== "admin") {
      return NextResponse.redirect(new URL("/login?role=courier&redirect=/courier", request.url));
    }
  }

  // 5. Protect Customer Account, Checkout & Refunds
  if (pathname.startsWith("/account") || pathname.startsWith("/checkout") || pathname.startsWith("/refunds")) {
    if (!roleCookie) {
      return NextResponse.redirect(new URL(`/login?role=customer&redirect=${encodeURIComponent(pathname)}`, request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/admin/:path*",
    "/vendor/:path*",
    "/courier/:path*",
    "/account/:path*",
    "/checkout/:path*",
    "/refunds/:path*",
  ],
};
