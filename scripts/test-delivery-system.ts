import { createClient as createServerClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'

// Load environment variables
dotenv.config({ path: path.join(process.cwd(), '.env.local') })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createServerClient(supabaseUrl, supabaseServiceKey)

async function testDeliverySystem() {
  console.log('🚀 Testing Delivery Engine...\n')

  // Test 1: Check v_delivery_health view
  console.log('📊 Test 1: Checking v_delivery_health view...')
  const { data: deliveryProjects, error: viewError } = await supabase
    .from('v_delivery_health')
    .select('*')
    .order('health_status', { ascending: false })

  if (viewError) {
    console.error('❌ Error:', viewError)
  } else {
    console.log(`✅ Found ${deliveryProjects?.length || 0} delivery projects`)
  }

  // Test 2: Check active delivery projects (not complete or churned)
  console.log('\n📦 Test 2: Checking active delivery projects...')
  const { data: activeDeals, error: dealsError } = await supabase
    .from('deals')
    .select('*, clients(name)')
    .in('status', ['discovery', 'build', 'testing', 'hypercare', 'maintenance'])

  if (dealsError) {
    console.error('❌ Error:', dealsError)
  } else {
    console.log(`✅ Found ${activeDeals?.length || 0} active delivery deals`)
    if (activeDeals && activeDeals.length > 0) {
      console.log('\n   Active projects:')
      activeDeals.forEach((deal: any) => {
        console.log(`   - ${deal.clients?.name || 'Unknown'} (${deal.status})`)
      })
    }
  }

  // Test 3: Check scope versions
  console.log('\n📋 Test 3: Checking scope versions...')
  const { data: scopes, error: scopesError } = await supabase
    .from('scope_versions')
    .select('*, deals(*, clients(name))')
    .eq('status', 'published')

  if (scopesError) {
    console.error('❌ Error:', scopesError)
  } else {
    console.log(`✅ Found ${scopes?.length || 0} published scope versions`)
    if (scopes && scopes.length > 0) {
      console.log('\n   Scoped projects:')
      scopes.slice(0, 5).forEach((scope: any) => {
        console.log(`   - ${scope.deals?.clients?.name || 'Unknown'}: ${scope.total_hours} hours`)
      })
    }
  }

  // Test 4: Check hours entries
  console.log('\n⏱️  Test 4: Checking hours entries...')
  const { count: hoursCount } = await supabase
    .from('hours_entries')
    .select('*', { count: 'exact', head: true })

  console.log(`✅ Total hours entries: ${hoursCount || 0}`)

  if (hoursCount && hoursCount > 0) {
    const { data: recentHours } = await supabase
      .from('hours_entries')
      .select('*, deals(*, clients(name))')
      .order('date', { ascending: false })
      .limit(5)

    if (recentHours && recentHours.length > 0) {
      console.log('\n   Recent hours entries:')
      recentHours.forEach((entry: any) => {
        console.log(`   - ${entry.deals?.clients?.name || 'Unknown'}: ${entry.hours} hrs on ${entry.date}`)
      })
    }
  }

  // Test 5: Check modules
  console.log('\n🧩 Test 5: Checking modules...')
  const { count: modulesCount } = await supabase
    .from('modules')
    .select('*', { count: 'exact', head: true })

  console.log(`✅ Total modules: ${modulesCount || 0}`)

  // Test 6: Check change requests (scope creep)
  console.log('\n🔄 Test 6: Checking change requests...')
  const { data: changeRequests, error: crError } = await supabase
    .from('change_requests')
    .select('*, deals(*, clients(name))')
    .eq('status', 'pending')

  if (crError) {
    console.error('❌ Error:', crError)
  } else {
    console.log(`✅ Pending change requests: ${changeRequests?.length || 0}`)
  }

  // Summary
  console.log('\n' + '='.repeat(60))
  console.log('📋 DELIVERY SYSTEM STATUS')
  console.log('='.repeat(60))

  const issues: string[] = []
  const working: string[] = []

  if (!deliveryProjects || deliveryProjects.length === 0) {
    issues.push('❌ No projects in v_delivery_health view')
  } else {
    working.push(`✅ ${deliveryProjects.length} projects tracked`)
  }

  if (!activeDeals || activeDeals.length === 0) {
    issues.push('⚠️  No active delivery deals (discovery/build/testing/hypercare)')
  } else {
    working.push(`✅ ${activeDeals.length} active delivery deals`)
  }

  if (!scopes || scopes.length === 0) {
    issues.push('⚠️  No published scope versions (hours tracking unavailable)')
  } else {
    working.push(`✅ ${scopes.length} projects with published scopes`)
  }

  if (!hoursCount || hoursCount === 0) {
    issues.push('⚠️  No hours entries (burndown charts unavailable)')
  } else {
    working.push(`✅ ${hoursCount} hours entries logged`)
  }

  if (modulesCount === 0) {
    issues.push('⚠️  No modules defined (module progress unavailable)')
  } else {
    working.push(`✅ ${modulesCount} modules defined`)
  }

  console.log('\n✅ WORKING:')
  working.forEach(item => console.log('   ' + item))

  if (issues.length > 0) {
    console.log('\n⚠️  NEEDS ATTENTION:')
    issues.forEach(item => console.log('   ' + item))
  }

  // Recommendations
  console.log('\n📌 RECOMMENDATIONS:')

  if (!activeDeals || activeDeals.length === 0) {
    console.log('   1. Move some deals to active delivery stages:')
    console.log('      - Change deal status from "proposal" to "discovery", "build", etc.')
  }

  if (!scopes || scopes.length === 0) {
    console.log('   2. Create and publish scope versions:')
    console.log('      - Add scope_versions with total_hours for active deals')
  }

  if (!hoursCount || hoursCount === 0) {
    console.log('   3. Import hours data:')
    console.log('      - Use CSV upload or create hours_entries manually')
  }

  if (modulesCount === 0) {
    console.log('   4. Define modules for scopes:')
    console.log('      - Add modules to scope_versions for detailed tracking')
  }

  console.log('\n📍 Access Delivery Dashboard at: http://localhost:3000/delivery')
}

testDeliverySystem()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('❌ Test failed:', error)
    process.exit(1)
  })
