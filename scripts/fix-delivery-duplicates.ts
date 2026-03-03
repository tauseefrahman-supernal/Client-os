import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.join(process.cwd(), '.env.local') })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function fixDuplicates() {
  console.log('🔧 Fixing Delivery Duplicates...\n')

  // Get all clients with multiple active deals
  const { data: deals } = await supabase
    .from('deals')
    .select(`
      id,
      client_id,
      status,
      created_at,
      clients (name),
      scope_versions (
        id,
        status,
        total_hours,
        created_at,
        modules (id, hours_estimate)
      )
    `)
    .in('status', ['discovery', 'build', 'testing', 'hypercare'])
    .order('created_at', { ascending: false })

  if (!deals) {
    console.error('Failed to fetch deals')
    return
  }

  // Group by client
  const byClient = deals.reduce((acc: any, deal: any) => {
    const clientName = deal.clients?.name || 'Unknown'
    if (!acc[clientName]) {
      acc[clientName] = []
    }
    acc[clientName].push(deal)
    return acc
  }, {})

  // For each client with multiple deals, keep only the primary one
  for (const [clientName, clientDeals] of Object.entries(byClient) as any) {
    if (clientDeals.length === 1) {
      console.log(`✓ ${clientName}: Only 1 deal, keeping it`)
      continue
    }

    console.log(`\n${clientName}: ${clientDeals.length} deals found`)

    // Sort by: 1) has scope_versions, 2) most recent
    clientDeals.sort((a: any, b: any) => {
      const aHasScope = a.scope_versions && a.scope_versions.length > 0
      const bHasScope = b.scope_versions && b.scope_versions.length > 0

      if (aHasScope && !bHasScope) return -1
      if (!aHasScope && bHasScope) return 1

      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })

    const primaryDeal = clientDeals[0]
    const hasScope = primaryDeal.scope_versions && primaryDeal.scope_versions.length > 0

    console.log(`  Keeping: ${primaryDeal.id.slice(0, 8)}... (${hasScope ? 'has scope' : 'no scope'})`)

    // Move others to contracted
    for (let i = 1; i < clientDeals.length; i++) {
      const deal = clientDeals[i]
      const { error } = await supabase
        .from('deals')
        .update({ status: 'contracted' })
        .eq('id', deal.id)

      if (error) {
        console.error(`  ✗ Failed to update deal ${deal.id}:`, error.message)
      } else {
        console.log(`  Archived: ${deal.id.slice(0, 8)}... → contracted`)
      }
    }
  }

  console.log('\n✅ Duplicates fixed!')

  // Now create hours entries
  console.log('\n📊 Creating hours entries...\n')

  const { data: activeDeals } = await supabase
    .from('deals')
    .select(`
      id,
      clients (name),
      scope_versions!inner (
        id,
        total_hours,
        status,
        modules (
          id,
          name,
          hours_estimate
        )
      )
    `)
    .in('status', ['discovery', 'build', 'testing', 'hypercare'])

  if (!activeDeals || activeDeals.length === 0) {
    console.log('No active deals found')
    return
  }

  for (const deal of activeDeals) {
    const clientName = (deal.clients as any)?.name || 'Unknown'
    const scopes = deal.scope_versions as any[]

    if (!scopes || scopes.length === 0) continue

    // Find published scope or use first one
    const scope = scopes.find((s: any) => s.status === 'published') || scopes[0]
    const modules = scope.modules || []

    if (modules.length === 0) {
      console.log(`  ${clientName}: No modules, skipping`)
      continue
    }

    const totalHours = scope.total_hours || 0

    // Create realistic progress: 10-40% complete
    const progressPercent = Math.random() * 0.3 + 0.1
    const hoursToLog = Math.floor(totalHours * progressPercent)

    // Distribute across first 2-3 modules
    const activeModules = modules.slice(0, Math.min(3, modules.length))
    let remainingHours = hoursToLog

    for (let i = 0; i < activeModules.length; i++) {
      const module = activeModules[i]
      const isLast = i === activeModules.length - 1

      // Allocate hours
      const moduleAllocation = isLast
        ? remainingHours
        : Math.floor(remainingHours / (activeModules.length - i))

      if (moduleAllocation === 0) continue

      // Create 3-5 hour entries over past 2 weeks
      const entriesCount = Math.floor(Math.random() * 3) + 3
      const hoursPerEntry = Math.floor(moduleAllocation / entriesCount)

      for (let j = 0; j < entriesCount; j++) {
        const daysAgo = Math.floor(Math.random() * 14) + 1
        const date = new Date()
        date.setDate(date.getDate() - daysAgo)

        const entryHours = j === entriesCount - 1
          ? moduleAllocation - (hoursPerEntry * (entriesCount - 1))
          : hoursPerEntry

        if (entryHours <= 0) continue

        await supabase.from('hours_entries').insert({
          deal_id: deal.id,
          module_id: module.id,
          date: date.toISOString().split('T')[0],
          hours: entryHours,
          description: `Work on ${module.name}`,
          user_email: 'mason@supernal.ai',
        })
      }

      remainingHours -= moduleAllocation
    }

    const percent = Math.round((hoursToLog / totalHours) * 100)
    console.log(`  ✓ ${clientName}: ${hoursToLog}/${totalHours} hrs (${percent}%)`)
  }

  console.log('\n✅ All fixed! Refresh the delivery page.')
}

fixDuplicates().catch(console.error)
