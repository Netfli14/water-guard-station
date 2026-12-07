import { NextRequest, NextResponse } from "next/server";
import { portalCookieOptions } from "./portal-auth";

export const oauthCookie = "waterguard_google_pkce";
export const oauthCookieOptions = { ...portalCookieOptions, path: "/api/portal/google" };
export const noStore = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

export function googleSiteOrigin(request: NextRequest) {
  const site = new URL(process.env.WATERGUARD_SITE_URL ?? "");
  const local = site.protocol === "http:" && ["localhost", "127.0.0.1"].includes(site.hostname);
  if ((!local && site.protocol !== "https:") || site.origin !== request.nextUrl.origin) throw new Error("oauth_site_unconfigured");
  return site.origin;
}

export function oauthError(error: "failed" | "unavailable") {
  const response = new NextResponse(null, {
    status: 303, headers: { ...noStore, Location: `/login?google=${error}` },
  });
  response.cookies.set(oauthCookie, "", { ...oauthCookieOptions, maxAge: 0 });
  return response;
}
