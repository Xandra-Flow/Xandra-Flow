
import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Helper to get the configured client
export const getSupabaseClient = (): SupabaseClient | null => {
    const url = localStorage.getItem('xf_supabase_url'); // Updated
    const key = localStorage.getItem('xf_supabase_key'); // Updated

    if (url && key) {
        return createClient(url, key);
    }
    return null;
};

// Export a default client if configured, otherwise a dummy or null
// NOTE: This static export might be null if not configured. 
// Components should prefer using `databaseService` or `getSupabaseClient`
export const supabase = getSupabaseClient() as SupabaseClient;
