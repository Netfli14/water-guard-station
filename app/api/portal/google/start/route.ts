import { NextRequest, NextResponse } from "next/server";
import { assertSessionSigningConfigured } from "@/lib/portal-auth";
import { googleSignInConfigured, supabaseAuthUrl } from "@/lib/supabase";
import { googleSiteOrigin, noStore, oauthCookie, oauthCookieOptions, oauthError } from "@/lib/portal-google";

export async function POST(request: NextRequest) {
  try {
    const site = googleSiteOrigin(request);
    if (!googleSignInConfigured()) return oauthError("unavailable");
    if (request.headers.get("origin") !== site) return new NextResponse(null, { status: 403, headers: noStore });
    await assertSessionSigningConfigured();

    const verifier = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, "0")).join("");
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    const challenge = btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const url = supabaseAuthUrl("authorize");
    url.search = new URLSearchParams({
      provider: "google", redirect_to: new URL("/api/portal/google/callback", site).href,
      code_challenge: challenge, code_challenge_method: "s256",
    }).toString();

    const response = NextResponse.redirect(url, { status: 303, headers: noStore });
    response.cookies.set(oauthCookie, verifier, { ...oauthCookieOptions, maxAge: 600 });
    return response;
  } catch {
    return oauthError("unavailable");
  }
}
