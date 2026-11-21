// Quoin Supabase client configuration.
// Use sessionStorage so a fresh browser tab requires login again, while
// keeping the OAuth PKCE/session data available across Google's redirect.
const config = window.QUOIN_SUPABASE_CONFIG;

if (!window.supabase || !config?.url || !config?.publishableKey) {
  throw new Error('Quoin Supabase configuration is missing or the Supabase library did not load.');
}

const supabaseClient = window.supabase.createClient(
  config.url,
  config.publishableKey,
  {
    auth: {
      storage: window.sessionStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  }
);

window.supabaseClient = supabaseClient;
