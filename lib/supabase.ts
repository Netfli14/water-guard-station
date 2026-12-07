function projectUrl() {
  return process.env.SUPABASE_URL?.replace(/\/$/, "");
}

function serviceKey() {
  return process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
}

function publicKey() {
  return process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
}

export function supabaseStorageConfigured() {
  return Boolean(projectUrl() && serviceKey());
}

export function googleSignInConfigured() {
  return process.env.SUPABASE_GOOGLE_AUTH_ENABLED === "true"
    && Boolean(projectUrl() && publicKey() && serviceKey() && process.env.WATERGUARD_SITE_URL);
}

export function supabaseAuthUrl(path: string) {
  return new URL(`/auth/v1/${path}`, projectUrl());
}

export async function exchangeGoogleCode(code: string, verifier: string) {
  const response = await fetch(supabaseAuthUrl("token?grant_type=pkce"), {
    method: "POST",
    cache: "no-store",
    headers: { apikey: publicKey()!, "Content-Type": "application/json" },
    body: JSON.stringify({ auth_code: code, code_verifier: verifier }),
  });
  if (!response.ok) return null;
  const result = await response.json() as {
    user?: { id?: string; email?: string; user_metadata?: { full_name?: unknown; name?: unknown } };
  };
  return result.user;
}

export function supabaseRest(path: string, options: RequestInit = {}) {
  const key = serviceKey();
  if (!projectUrl() || !key) throw new Error("storage_unconfigured");
  const headers = new Headers(options.headers);
  headers.set("apikey", key);
  // Legacy service-role keys are JWTs. New secret keys go in apikey only.
  if (!key.startsWith("sb_secret_")) headers.set("Authorization", `Bearer ${key}`);
  headers.set("Content-Type", "application/json");
  return fetch(`${projectUrl()}/rest/v1/${path}`, { ...options, cache: "no-store", headers });
}
