import { createClient as createServerClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'

// Load environment variables
dotenv.config({ path: path.join(process.cwd(), '.env.local') })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createServerClient(supabaseUrl, supabaseServiceKey)

// Sample module templates
const moduleTemplates = {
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

async function createModules() {
  console.log('🧩 Creating modules for scope versions...\n')

  // Get all scope versions with deal and client info
  const { data: scopes, error: scopesError } = await supabase
    .from('scope_versions')
    .select('id, total_hours, deals(deal_size, clients(name))')

  if (scopesError) {
    console.error('❌ Error fetching scopes:', scopesError)
    return
  }

  if (!scopes || scopes.length === 0) {
    console.log('⚠️  No scope versions found')
    return
  }

  console.log(`📋 Found ${scopes.length} scope versions\n`)

  let createdModules = 0

  for (const scope of scopes) {
    const clientName = (scope as any).deals?.clients?.name || 'Unknown'
    const dealSize = (scope as any).deals?.deal_size || 'M'

    console.log(`\n📦 ${clientName} (${dealSize})`)

    // Check if modules already exist
    const { count: existingCount } = await supabase
      .from('modules')
      .select('*', { count: 'exact', head: true })
      .eq('scope_version_id', scope.id)

    if (existingCount && existingCount > 0) {
      console.log(`   ⏭️  ${existingCount} modules already exist, skipping`)
      continue
    }

    // Determine template based on deal size and total hours
    let moduleList = moduleTemplates.medium
    if (dealSize === 'S' || scope.total_hours <= 200) {
      moduleList = moduleTemplates.small
    } else if (dealSize === 'L' || scope.total_hours >= 800) {
      moduleList = moduleTemplates.large
    }

    // Create modules
    for (let i = 0; i < moduleList.length; i++) {
      const module = moduleList[i]

      const { error: moduleError } = await supabase
        .from('modules')
        .insert({
          scope_version_id: scope.id,
          module_number: `${i + 1}`,
          name: module.name,
          objective: `Complete ${module.name} for ${clientName}`,
          hours_estimate: module.hours,
          hours_confidence: 'medium',
          sort_order: i + 1,
        })

      if (moduleError) {
        console.error(`   ❌ Error creating module ${i + 1}:`, moduleError.message)
      } else {
        createdModules++
        console.log(`   ✅ ${i + 1}. ${module.name} (${module.hours}h)`)
      }
    }
  }

  console.log('\n' + '='.repeat(60))
  console.log('📊 MODULES CREATED')
  console.log('='.repeat(60))
  console.log(`✅ Created ${createdModules} modules total`)
  console.log('\n📍 Check the delivery dashboard at: http://localhost:3000/delivery')
  console.log('📍 View module progress on client detail pages')
}

createModules()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('❌ Failed:', error)
    process.exit(1)
  })
