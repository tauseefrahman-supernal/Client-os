import { createClient as createServerClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'

// Load environment variables
dotenv.config({ path: path.join(process.cwd(), '.env.local') })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createServerClient(supabaseUrl, supabaseServiceKey)

// Sample module templates for different project types
const sampleModules = {
  small: [
    { name: 'Initial Setup & Configuration', hours: 40 },
    { name: 'Core Feature Development', hours: 80 },
    { name: 'Testing & QA', hours: 30 },
    { name: 'Deployment & Handoff', hours: 20 },
  ],
  medium: [
    { name: 'Discovery & Requirements', hours: 60 },
    { name: 'Technical Architecture', hours: 80 },
    { name: 'Core Feature Development', hours: 160 },
    { name: 'Integration & APIs', hours: 100 },
    { name: 'Testing & QA', hours: 60 },
    { name: 'Deployment & Training', hours: 40 },
  ],
  large: [
    { name: 'Discovery & Scoping', hours: 100 },
    { name: 'System Architecture', hours: 120 },
    { name: 'Core Platform Development', hours: 240 },
    { name: 'Advanced Features', hours: 160 },
    { name: 'Integration Layer', hours: 140 },
    { name: 'Testing & QA', hours: 100 },
    { name: 'Deployment & Migration', hours: 80 },
    { name: 'Documentation & Training', hours: 60 },
  ],
}

async function setupDeliveryData() {
  console.log('🚀 Setting up Delivery Engine data...\n')

  // Get active delivery deals
  const { data: activeDeals, error: dealsError } = await supabase
    .from('deals')
    .select('id, client_id, deal_size, clients(name)')
    .in('status', ['discovery', 'build', 'testing', 'hypercare', 'maintenance'])

  if (dealsError) {
    console.error('❌ Error fetching deals:', dealsError)
    return
  }

  if (!activeDeals || activeDeals.length === 0) {
    console.log('⚠️  No active delivery deals found')
    return
  }

  console.log(`📦 Found ${activeDeals.length} active delivery deals\n`)

  let createdScopes = 0
  let createdModules = 0

  for (const deal of activeDeals) {
    const clientName = (deal as any).clients?.name || 'Unknown'
    console.log(`\n📋 Processing: ${clientName}`)

    // Check if scope already exists
    const { data: existingScope } = await supabase
      .from('scope_versions')
      .select('id')
      .eq('deal_id', deal.id)
      .single()

    if (existingScope) {
      console.log('   ⏭️  Scope already exists, skipping')
      continue
    }

    // Determine module template based on deal size
    let moduleTemplate = sampleModules.medium
    let totalHours = 500

    if (deal.deal_size === 'S') {
      moduleTemplate = sampleModules.small
      totalHours = 170
    } else if (deal.deal_size === 'L') {
      moduleTemplate = sampleModules.large
      totalHours = 1000
    }

    console.log(`   Size: ${deal.deal_size || 'M'} → ${totalHours} hours`)

    // Create scope version
    const { data: scope, error: scopeError } = await supabase
      .from('scope_versions')
      .insert({
        deal_id: deal.id,
        version_number: 1,
        status: 'published',
        total_hours: totalHours,
        change_notes: 'Initial scope created for delivery tracking',
        published_at: new Date().toISOString(),
      })
      .select()
      .single()

    if (scopeError) {
      console.error(`   ❌ Error creating scope:`, scopeError)
      continue
    }

    createdScopes++
    console.log(`   ✅ Created scope version with ${totalHours} hours`)

    // Create modules
    for (let i = 0; i < moduleTemplate.length; i++) {
      const module = moduleTemplate[i]

      const { error: moduleError } = await supabase
        .from('modules')
        .insert({
          scope_version_id: scope.id,
          module_number: `${i + 1}`,
          name: module.name,
          objective: `${module.name} for ${clientName}`,
          hours_estimate: module.hours,
          hours_confidence: 'medium',
          sort_order: i + 1,
        })

      if (moduleError) {
        console.error(`   ❌ Error creating module:`, moduleError)
      } else {
        createdModules++
        console.log(`   ✅ Module ${i + 1}: ${module.name} (${module.hours}h)`)
      }
    }
  }

  // Summary
  console.log('\n' + '='.repeat(60))
  console.log('📊 SETUP COMPLETE')
  console.log('='.repeat(60))
  console.log(`✅ Created ${createdScopes} scope versions`)
  console.log(`✅ Created ${createdModules} modules`)
  console.log('\n📍 Now check: http://localhost:3000/delivery')
  console.log('   You should see:')
  console.log('   - Hours progress (e.g., 8/500 hrs)')
  console.log('   - Health status badges')
  console.log('   - Module progress on client detail pages')
}

setupDeliveryData()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('❌ Setup failed:', error)
    process.exit(1)
  })
