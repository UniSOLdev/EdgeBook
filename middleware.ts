import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/plan/:path*",
    "/journal/:path*",
    "/analytics/:path*",
    "/learn/:path*",
    "/settings/:path*",
    "/onboarding/:path*",
    "/strategies/:path*",
    "/bots/:path*",
    "/reset-password",
    "/sign-in",
    "/sign-up",
    "/forgot-password",
    "/auth/callback",
  ],
};
