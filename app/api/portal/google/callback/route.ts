import { NextRequest, NextResponse } from "next/server";
import { SESSION_SECONDS, setPortalCookies, signSession, visitorId } from "@/lib/portal-auth";
import { googleSiteOrigin, noStore, oauthCookie, oauthCookieOptions, oauthError } from "@/lib/portal-google";
import { normalizeDisplayName, saveGoogleProfile } from "@/lib/portal-profiles";
import { recordPortalEntry } from "@/lib/portal-storage";
import { exchangeGoogleCode, googleSignInConfigured } from "@/lib/supabase";
import { normalizeEmail } from "@/lib/user-auth";

export async function GET(request: NextRequest) {
  try {
    const site = googleSiteOrigin(request);
    if (!googleSignInConfigured()) return oauthError("unavailable");
    const code = request.nextUrl.searchParams.get("code");
    const verifier = request.cookies.get(oauthCookie)?.value;
    if (!code || code.length > 512 || !verifier || !/^[a-f0-9]{64}$/.test(verifier)) return oauthError("failed");

    const user = await exchangeGoogleCode(code, verifier);
    const email = user?.email && normalizeEmail(user.email);
    if (!email || !user?.id || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(user.id)) return oauthError("failed");
    const displayName = normalizeDisplayName(user.user_metadata?.full_name) ?? normalizeDisplayName(user.user_metadata?.name);
    const token = await signSession({
      role: "user", id: user.id, email, displayName, expiresAt: Date.now() + SESSION_SECONDS * 1000,
    });
    await saveGoogleProfile(user.id, email, displayName);

    const visitor = visitorId(request);
    const response = NextResponse.redirect(new URL("/dashboard", site), { status: 303, headers: noStore });
    response.cookies.set(oauthCookie, "", { ...oauthCookieOptions, maxAge: 0 });
    setPortalCookies(response, token, visitor);
    await recordPortalEntry("user", visitor);
    return response;
  } catch {
    return oauthError("failed");
  }
}
