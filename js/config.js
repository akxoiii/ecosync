'use strict';
/* EcoSync configuration.
 *
 * Leave both values empty to run with local data on this device only.
 *
 * For real shared data across phones/laptops:
 *   1. Create a free project at https://supabase.com
 *   2. Run supabase/schema.sql in Supabase Dashboard -> SQL Editor
 *   3. Paste your Project URL and anon public key below
 *      (Supabase Dashboard -> Project Settings -> API)
 *   4. Redeploy. The badge in EcoSync will read "Supabase connected".
 *
 * The anon key is designed to be public in a web app; access is controlled
 * by the Row Level Security policies in supabase/schema.sql. Never paste
 * the service_role key here.
 */
window.ECOSYNC_CONFIG = {
  supabaseUrl: 'https://vhnhnzobswgfcfmkpddu.supabase.co',       // e.g. 'https://abcdefghijkl.supabase.co'
  supabaseAnonKey: 'sb_publishable_fE72DD-lGNFoa5r5NMCmng_yaCagJlf'    // e.g. 'eyJhbGciOi...'
};
