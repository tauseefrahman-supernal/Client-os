/**
 * Authentication Utility Functions
 */

import { createClient as createServerClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

/**
 * Get the currently logged-in user
 * Returns null if not authenticated
 */
export async function getCurrentUser() {
  const supabase = await createServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
}

/**
 * Require authentication - redirects to login if not authenticated
 * Use this in Server Components that require auth
 */
export async function requireAuth() {
  const user = await getCurrentUser()
  if (!user) {
    redirect('/login')
  }
  return user
}

/**
 * Check if user is authenticated
 */
export async function isAuthenticated() {
  const user = await getCurrentUser()
  return !!user
}
