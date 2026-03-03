/**
 * Create Admin User in Supabase
 */
import { config } from 'dotenv'
import { resolve } from 'path'

// Load environment variables from .env.local
config({ path: resolve(process.cwd(), '.env.local') })

import { createClient } from '@supabase/supabase-js'
import * as readline from 'readline'

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
})

function question(query: string): Promise<string> {
  return new Promise((resolve) => rl.question(query, resolve))
}

async function createAdminUser() {
  console.log('\n🔐 Supernal Client OS - Admin User Creation')
  console.log('='.repeat(50))

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !supabaseKey) {
    console.error('\n❌ Missing Supabase credentials in .env.local')
    process.exit(1)
  }

  console.log('\n✅ Supabase credentials found')

  const email = await question('\n📧 Enter admin email: ')
  if (!email || !email.includes('@')) {
    console.error('❌ Invalid email')
    process.exit(1)
  }

  const password = await question('🔑 Enter password (min 8 chars): ')
  if (!password || password.length < 8) {
    console.error('❌ Password must be at least 8 characters')
    process.exit(1)
  }

  const confirm = await question('🔑 Confirm password: ')
  if (password !== confirm) {
    console.error('❌ Passwords do not match')
    process.exit(1)
  }

  rl.close()

  console.log('\n⏳ Creating admin user...')

  try {
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    })

    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { role: 'admin', name: 'Admin User' }
    })

    if (error) {
      console.error('\n❌ Error:', error.message)
      process.exit(1)
    }

    console.log('\n✅ Admin user created!')
    console.log('\n📋 Details:')
    console.log(`   Email: ${email}`)
    console.log(`   User ID: ${data.user?.id}`)
    console.log('\n🎉 You can now login at http://localhost:3000')
    console.log('='.repeat(50))
  } catch (error: any) {
    console.error('\n❌ Error:', error.message)
    process.exit(1)
  }
}

createAdminUser()
