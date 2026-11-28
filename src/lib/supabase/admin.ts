import { createClient } from "@supabase/supabase-js";
import { publicEnv, getServerEnv, isSupabaseConfigured } from "@/lib/env";

/**
 * Service-role Supabase client for strictly verified server-side workflows
 * (webhooks, atomic RPC orchestration, admin provisioning, signed storage URLs).
 * Never import this module in any Client Component.
 */
export function createSupabaseAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error("createSupabaseAdminClient() cannot run in the browser.");
  }

  const serverEnv = getServerEnv();
  if (!isSupabaseConfigured() || !serverEnv.supabaseServiceRoleKey) {
    return null;
  }

  return createClient(publicEnv.supabaseUrl, serverEnv.supabaseServiceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
