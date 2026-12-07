import { NextRequest, NextResponse } from "next/server";
import {
  assertSessionSigningConfigured, digest, equalSecret, hashPortalPassword, portalCookieOptions,
  readSession, SESSION_COOKIE, SESSION_SECONDS, setPortalCookies, signSession, visitorId, type PortalRole,
} from "@/lib/portal-auth";
import { countRecords, getRecord, portalStorageConfigured, putRecord, recordPortalEntry, type PortalRecord } from "@/lib/portal-storage";
import { findPasswordAccount, normalizeDisplayName, savePasswordAccount } from "@/lib/portal-profiles";
import { googleSignInConfigured, supabaseStorageConfigured } from "@/lib/supabase";
import { normalizeEmail } from "@/lib/user-auth";

const headers = { "Cache-Control": "no-store" };
type Account = { id: string; email: string; salt: string; hash: string; displayName?: string };
const errorResponse = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

export async function GET(request: NextRequest) {
  const session = await readSession(request);
  return NextResponse.json({
    session: session ? { role: session.role, email: session.email, displayName: session.displayName } : null,
    googleSignIn: googleSignInConfigured(),
  }, { headers });
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin"), host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  try {
    if (origin && new URL(origin).host !== host) return errorResponse("forbidden", 403);
  } catch { return errorResponse("forbidden", 403); }
  const body = await request.json().catch(() => null) as {
    role?: PortalRole; action?: string; email?: unknown; password?: unknown; code?: unknown; displayName?: unknown;
  } | null;
  if (!body || !["user", "admin", "jury"].includes(body.role || "")) return errorResponse("invalid_input", 400);
  const role = body.role!, visitor = visitorId(request);
  let stage = "session_setup";
  try {
    await assertSessionSigningConfigured();
    stage = "rate_limit_read";
    const ip = request.headers.get("x-vercel-forwarded-for") || request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || visitor;
    const bucket = await digest(`${ip}:${Math.floor(Date.now() / 300000)}`), attempts = `auth-limit:${bucket}`;
    if (await countRecords(attempts) >= 30) return errorResponse("rate_limited", 429);
    stage = "rate_limit_write";
    await putRecord(attempts, crypto.randomUUID(), { createdAt: Date.now() }, true);
    stage = "account";
    let id = visitor, email: string | undefined, displayName: string | undefined;
    let pendingAccount: { key: string; record: Account & PortalRecord; legacy: boolean } | undefined;
    const useSupabase = supabaseStorageConfigured();
    if (role === "admin") {
      const code = process.env.WATERGUARD_ADMIN_CODE || process.env.ADMIN_PASSWORD;
      if (!code || (useSupabase && code.length < 16)) return errorResponse("unavailable", 503);
      if (typeof body.code !== "string" || !equalSecret(body.code, code)) return errorResponse("invalid_code", 401);
    } else if (role === "user") {
      email = typeof body.email === "string" ? normalizeEmail(body.email) || undefined : undefined;
      if (!email || typeof body.password !== "string" || body.password.length < 8 || body.password.length > 128 || !["login", "register"].includes(body.action || "")) return errorResponse("invalid_input", 400);
      const accountKey = await digest(email);
      const stored = useSupabase ? await findPasswordAccount(email) : null;
      const legacy = !stored && await portalStorageConfigured()
        ? await getRecord<Account & PortalRecord>("accounts", accountKey) : null;
      let account = stored ?? legacy;
      if (body.action === "register") {
        if (account) return errorResponse("exists", 409);
        displayName = normalizeDisplayName(body.displayName);
        if (body.displayName !== undefined && !displayName) return errorResponse("invalid_display_name", 400);
        const salt = crypto.randomUUID();
        const record = { id: crypto.randomUUID(), email, salt, hash: await hashPortalPassword(body.password, salt), displayName, createdAt: Date.now() };
        account = record;
        pendingAccount = { key: accountKey, record, legacy: false };
      } else {
        const hash = await hashPortalPassword(body.password, account?.salt || "missing-account-timing-salt");
        if (!account || !equalSecret(hash, account.hash)) return errorResponse("invalid_credentials", 401);
        if (useSupabase && legacy) pendingAccount = { key: accountKey, record: legacy, legacy: true };
      }
      id = account.id;
      displayName = account.displayName;
    }
    stage = "session_sign";
    const token = await signSession({ role, id, email, displayName, expiresAt: Date.now() + SESSION_SECONDS * 1000 });
    if (pendingAccount) {
      stage = "account_save";
      const { key, record, legacy } = pendingAccount;
      const created = useSupabase
        ? await savePasswordAccount(record, legacy)
        : await putRecord("accounts", key, record, true);
      if (!created && !legacy) return errorResponse("exists", 409);
    }
    stage = "session_cookie";
    const response = NextResponse.json({ ok: true, role, redirect: role === "user" ? "/dashboard" : role === "admin" ? "/operator" : "/map" }, { headers });
    setPortalCookies(response, token, visitor);
    await recordPortalEntry(role, visitor);
    return response;
  } catch {
    console.error("Water Guard sign-in unavailable", { stage });
    return NextResponse.json({ error: "unavailable", code: stage }, { status: 503, headers });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true }, { headers });
  response.cookies.set(SESSION_COOKIE, "", { ...portalCookieOptions, maxAge: 0 });
  return response;
}
