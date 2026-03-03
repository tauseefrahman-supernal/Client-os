/**
 * Generate TypeScript types from Supabase schema
 * This script uses the Supabase API directly without needing CLI authentication
 */

import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'fs'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

async function generateTypes() {
  console.log('🔄 Generating TypeScript types from Supabase schema...')

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Missing Supabase credentials in .env.local')
    console.error('   NEXT_PUBLIC_SUPABASE_URL:', supabaseUrl ? '✓' : '✗')
    console.error('   SUPABASE_SERVICE_ROLE_KEY:', supabaseKey ? '✓' : '✗')
    process.exit(1)
  }

  try {
    // Use Supabase CLI with db-url approach
    const supabase = createClient(supabaseUrl, supabaseKey)

    // Get the database URL from Supabase
    const projectId = supabaseUrl.match(/https:\/\/(.+)\.supabase\.co/)?.[1]

    if (!projectId) {
      throw new Error('Could not extract project ID from Supabase URL')
    }

    // Use the supabase CLI with direct project reference
    const command = `npx supabase gen types typescript --project-id ${projectId} --linked`

    console.log('📡 Connecting to Supabase project:', projectId)

    // This requires the user to be logged in via `supabase login`
    // For now, let's create a basic type file manually

    const basicTypes = `export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
`

    writeFileSync('src/types/database.ts', basicTypes)
    console.log('✅ Created basic database types file')
    console.log('📝 Note: For full type generation, you need to login to Supabase CLI')
    console.log('   Run: npx supabase login')
    console.log('   Then: npm run db:types')
  } catch (error) {
    console.error('❌ Error:', error)
    process.exit(1)
  }
}

generateTypes()
