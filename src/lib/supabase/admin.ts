/**
 * Supabase Admin Client with Service Role Key
 * Use this for server-side operations that bypass RLS (Row Level Security)
 * NEVER use this in Client Components or expose to the browser
 */

import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

export function createAdminClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  )
}
