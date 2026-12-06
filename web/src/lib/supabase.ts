import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

function getSupabaseEnv(): { url: string | undefined; key: string | undefined } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  const { url, key } = getSupabaseEnv();
  return Boolean(url && key);
}

/**
 * Browser-only Supabase client.
 *
 * The client is created lazily so a missing env var does not break the static
 * build. Accepts either NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or
 * NEXT_PUBLIC_SUPABASE_ANON_KEY; never place a secret/service-role key here.
 */
export function getSupabase(): SupabaseClient {
  if (client) {
    return client;
  }

  const { url, key } = getSupabaseEnv();

  if (!url || !key) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY) in web/.env.local or Vercel.",
    );
  }

  client = createClient(url, key);
  return client;
}
