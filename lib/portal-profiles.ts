import { supabaseRest } from "./supabase";

export function normalizeDisplayName(value: unknown) {
  if (typeof value !== "string") return undefined;
  const name = value.trim().replace(/\s+/g, " ");
  return name.length > 0 && name.length <= 100 && !/[\u0000-\u001f\u007f]/.test(name) ? name : undefined;
}

type PasswordAccount = {
  id: string;
  email: string;
  salt: string;
  hash: string;
  displayName?: string;
};

export async function findPasswordAccount(email: string): Promise<PasswordAccount | null> {
  const query = new URLSearchParams({
    provider: "eq.password",
    email: `eq.${email}`,
    select: "id,email,display_name,password_salt,password_hash",
    limit: "1",
  });
  const response = await supabaseRest(`waterguard_profiles?${query}`);
  if (!response.ok) throw new Error("profiles_unavailable");
  const [row] = await response.json() as {
    id: string; email: string; display_name: string | null; password_salt: string; password_hash: string;
  }[];
  return row ? {
    id: row.id, email: row.email, displayName: row.display_name ?? undefined,
    salt: row.password_salt, hash: row.password_hash,
  } : null;
}

export async function savePasswordAccount(account: PasswordAccount, legacy = false) {
  const response = await supabaseRest("waterguard_profiles?on_conflict=provider,email", {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
    body: JSON.stringify({
      id: account.id, provider: "password", email: account.email, display_name: account.displayName,
      password_salt: account.salt, password_hash: account.hash, legacy_account: legacy,
    }),
  });
  if (!response.ok) throw new Error("profiles_unavailable");
  return ((await response.json()) as unknown[]).length === 1;
}

export async function saveGoogleProfile(id: string, email: string, displayName: string | undefined) {
  const response = await supabaseRest("waterguard_profiles?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ id, provider: "google", email, display_name: displayName }),
  });
  if (!response.ok) throw new Error("profiles_unavailable");
}

export async function countNewProfiles() {
  const response = await supabaseRest("waterguard_profiles?legacy_account=eq.false&select=id&limit=1", {
    method: "HEAD",
    headers: { Prefer: "count=exact" },
  });
  const count = response.headers.get("content-range")?.split("/").at(-1);
  if (!response.ok || !count || !/^\d+$/.test(count)) throw new Error("profiles_unavailable");
  return Number(count);
}
