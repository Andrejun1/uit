import { createClient } from "@supabase/supabase-js";

// Hanya untuk dipakai di server (route handler / server action).
// Service role key melewati RLS, jangan pernah diimpor di komponen client.
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    return null;
  }

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
