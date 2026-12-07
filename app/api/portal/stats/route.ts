import { countRecords } from "@/lib/portal-storage";
import { countNewProfiles } from "@/lib/portal-profiles";
import { supabaseStorageConfigured } from "@/lib/supabase";
export async function GET() {
  const headers = { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" };
  try {
    const [visitors, user, admin, jury, legacyAccounts, reports, cloudAccounts] = await Promise.all([
      ...["visitors", "entries:user", "entries:admin", "entries:jury", "accounts", "reports"].map(countRecords),
      supabaseStorageConfigured() ? countNewProfiles() : Promise.resolve(0),
    ]);
    return Response.json({ ok: true, visitors, entries: { user, admin, jury }, accounts: legacyAccounts + cloudAccounts, reports, updatedAt: Date.now() }, { headers });
  } catch { return Response.json({ ok: false, error: "storage_unavailable" }, { status: 503, headers }); }
}
