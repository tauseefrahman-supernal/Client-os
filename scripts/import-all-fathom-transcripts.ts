/**
 * Import All Fathom Transcripts
 *
 * Imports transcripts from Fathom and maps them to all clients
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { TranscriptSyncService } from '../src/lib/fathom/sync'
import { createAdminClient } from '../src/lib/supabase/admin'
import { subMonths } from 'date-fns'

// Load environment variables
config({ path: resolve(process.cwd(), '.env.local') })

async function importAllFathomTranscripts() {
  console.log('\n🎥 Supernal Client OS - Import All Fathom Transcripts')
  console.log('='.repeat(60))

  const supabase = createAdminClient()

  // Get all clients
  const { data: clients, error: clientsError } = await supabase
    .from('clients')
    .select('id, name')

  if (clientsError || !clients) {
    console.error('\n❌ Could not fetch clients')
    process.exit(1)
  }

  console.log(`\n✅ Found ${clients.length} clients in database`)

  // Build client name mappings (both exact and variations)
  const clientMappings: Record<string, string> = {}

  clients.forEach(client => {
    // Add exact name
    clientMappings[client.name] = client.id
    // Add lowercase version
    clientMappings[client.name.toLowerCase()] = client.id
    // Add shortened version (e.g., "Heritage Phase - 2" → "Heritage")
    const shortName = client.name.split(/[-–]|\bPhase\b/i)[0].trim()
    if (shortName !== client.name) {
      clientMappings[shortName] = client.id
      clientMappings[shortName.toLowerCase()] = client.id
    }
  })

  console.log(`\n🗺️  Created ${Object.keys(clientMappings).length} client name mappings`)

  // Calculate date for last 6 months
  const sixMonthsAgo = subMonths(new Date(), 6)
  console.log(`\n📅 Importing transcripts since: ${sixMonthsAgo.toISOString().split('T')[0]}`)

  // Create sync service and import
  console.log(`\n🔄 Starting import...`)
  const syncService = new TranscriptSyncService()

  try {
    const result = await syncService.syncTranscripts({
      since: sixMonthsAgo,
      clientMappings,
      contactNameMappings: {},
      dryRun: false,
    })

    // Print detailed summary
    console.log(`\n` + '='.repeat(60))
    console.log(`✅ Import Complete!`)
    console.log(`\n📊 Results:`)
    console.log(`   Total recordings found: ${result.total}`)
    console.log(`   Successfully imported: ${result.imported}`)
    console.log(`   Skipped (already imported): ${result.skipped}`)
    console.log(`   Could not map to client: ${result.unmapped.length}`)
    console.log(`   Errors: ${result.errors}`)

    if (result.imported > 0) {
      console.log(`\n📈 Imported transcripts by client:`)

      // Group by client
      const { data: transcripts } = await supabase
        .from('transcripts')
        .select('deal_id, title')
        .order('meeting_date', { ascending: false })

      if (transcripts) {
        const transcriptsByDeal = new Map<string, number>()
        transcripts.forEach(t => {
          transcriptsByDeal.set(t.deal_id, (transcriptsByDeal.get(t.deal_id) || 0) + 1)
        })

        // Get client names for deals
        for (const [dealId, count] of transcriptsByDeal.entries()) {
          const { data: deal } = await supabase
            .from('deals')
            .select('client_id')
            .eq('id', dealId)
            .single()

          if (deal) {
            const client = clients.find(c => c.id === deal.client_id)
            if (client) {
              console.log(`   ${client.name}: ${count} transcripts`)
            }
          }
        }
      }
    }

    if (result.unmapped.length > 0) {
      console.log(`\n⚠️  Unmapped transcripts (${result.unmapped.length}):`)
      result.unmapped.slice(0, 10).forEach((u, i) => {
        console.log(`   ${i + 1}. "${u.recording.title}"`)
      })

      if (result.unmapped.length > 10) {
        console.log(`   ... and ${result.unmapped.length - 10} more`)
      }

      console.log(`\n💡 Tip: These transcripts couldn't be auto-mapped.`)
      console.log(`   You can manually map them later via the UI.`)
    }

    console.log('='.repeat(60))
  } catch (error: any) {
    console.error('\n❌ Import failed:', error.message)
    process.exit(1)
  }
}

// Run if executed directly
if (require.main === module) {
  importAllFathomTranscripts().catch((error) => {
    console.error('\n❌ Fatal error:', error)
    process.exit(1)
  })
}

export { importAllFathomTranscripts }
