/* Quoin configuration.
   The publishable key is designed to be public: it only works together with the
   Row Level Security policies in supabase/schema.sql. NEVER put a service_role key here. */
window.QUOIN_CONFIG = {
  supabaseUrl: 'https://lakugakqbhjdkdzggizr.supabase.co',
  supabaseKey: 'sb_publishable_rtz_d364xC0Dupm0JkgJPw_c3MHzC4P',
  // Where Google / e-mail links return to. Must be listed under
  // Supabase → Authentication → URL Configuration → Redirect URLs.
  redirectTo: '',            // '' = <your-site>/index.html (same as the previous version)
  appName: 'Quoin',
  // Shown on the Privacy, Terms and Support pages. CHANGE THESE before submitting to a store.
  version: '3.1.0',
  legalName: 'Quoin',
  supportEmail: 'support@example.com',
  address: 'India'
};
