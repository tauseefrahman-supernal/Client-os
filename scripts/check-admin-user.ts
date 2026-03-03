import { config } from 'dotenv'
import { resolve } from 'path'
config({ path: resolve(process.cwd(), '.env.local') })

import { createClient } from '@supabase/supabase-js'

async function checkAdmin() {
  console.log('\\n🔍 Checking admin user status...\\n')

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Missing credentials')
    process.exit(1)
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  })

  try {
    const { data, error } = await supabase.auth.admin.listUsers()

    if (error) {
      console.error('❌ Error:', error.message)
      process.exit(1)
    }

    console.log(`Found ${data.users.length} user(s):\\n`)

    if (data.users.length === 0) {
      console.log('⚠️  No users found!')
      console.log('\\n💡 Run: npx tsx scripts/create-admin-user.ts')
    } else {
      data.users.forEach((user, i) => {
        console.log(`${i + 1}. Email: ${user.email}`)
        console.log(`   ID: ${user.id}`)
        console.log(`   Created: ${new Date(user.created_at).toLocaleDateString()}`)
        console.log(`   Email confirmed: ${user.email_confirmed_at ? '✅' : '❌'}`)
        console.log()
      })
    }
  } catch (error: any) {
    console.error('❌ Error:', error.message)
    process.exit(1)
  }
}

checkAdmin()
