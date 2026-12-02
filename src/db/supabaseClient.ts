import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let cachedKeySignature = '';

export function getSupabaseClient(): SupabaseClient {
  const url = process.env.SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim();

  if (!url || !key || url.includes('YOUR-PROJECT-REF') || key === 'MY_SUPABASE_SERVICE_ROLE_KEY') {
    throw new Error(
      'Supabase is not configured yet. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in the AI Studio Secrets panel.'
    );
  }

  const signature = `${url}::${key.slice(0, 12)}`;
  if (!cachedClient || cachedKeySignature !== signature) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedKeySignature = signature;
  }

  return cachedClient;
}
