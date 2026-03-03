/**
 * Import Fathom Transcripts for Last 6 Months
 *
 * This script imports transcripts from Fathom and maps them to clients.
 * For Adam Hodson CPA, it will look for "Adam Hodson" in call titles.
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { TranscriptSyncService } from '../src/lib/fathom/sync'
import { createAdminClient } from '../src/lib/supabase/admin'
import { subMonths } from 'date-fns'

// Load environment variables
config({ path: resolve(process.cwd(), '.env.local') })

async function importFathomTranscripts() {
  console.log('\n🎥 Supernal Client OS - Import Fathom Transcripts')
  console.log('='.repeat(60))

  // Get Adam Hodson CPA client ID
  const supabase = createAdminClient()
  const { data: adamClient, error: clientError } = await supabase
    .from('clients')
    .select('id, name')
    .eq('name', 'Adam Hodson CPA')
    .single()

  if (clientError || !adamClient) {
    console.error('\n❌ Could not find Adam Hodson CPA client')
    console.error('   Make sure to run import-adam-hodson.ts first!')
    process.exit(1)
  }

  console.log(`\n✅ Found client: ${adamClient.name} (ID: ${adamClient.id})`)

  // Prepare client mappings
  // The sync service will look for these client names in Fathom call titles
  const clientMappings: Record<string, string> = {
    'Adam Hodson': adamClient.id,
    'Adam Hodson CPA': adamClient.id,
    'adam hodson': adamClient.id,
    'Hodson': adamClient.id,
  }

  console.log(`\n🗺️  Client name mappings:`)
  Object.keys(clientMappings).forEach(name => {
    console.log(`   "${name}" → ${adamClient.name}`)
  })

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
      contactNameMappings: {}, // Could add known contact names here if needed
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

    if (result.unmapped.length > 0) {
      console.log(`\n⚠️  Unmapped transcripts (not related to Adam Hodson CPA):`)
      result.unmapped.slice(0, 10).forEach((u, i) => {
        console.log(`   ${i + 1}. "${u.recording.title}"`)
        console.log(`      Date: ${new Date(u.recording.created_at).toLocaleDateString()}`)
        console.log(`      Participants: ${u.recording.calendar_invitees?.map(p => p.name).join(', ') || 'None'}`)
      })

      if (result.unmapped.length > 10) {
        console.log(`   ... and ${result.unmapped.length - 10} more`)
      }

      console.log(`\n💡 Tip: These transcripts weren't mapped to Adam Hodson CPA.`)
      console.log(`   They may be for other clients. You can manually map them later.`)
    }

    if (result.imported > 0) {
      console.log(`\n🔗 View transcripts in app:`)
      console.log(`   http://localhost:3000/clients/${adamClient.id}`)
      console.log(`   (Click the "Transcripts" tab)`)
    }

    console.log('='.repeat(60))
  } catch (error: any) {
    console.error('\n❌ Import failed:', error.message)
    process.exit(1)
  }
}

// Run if executed directly
if (require.main === module) {
  importFathomTranscripts().catch((error) => {
    console.error('\n❌ Fatal error:', error)
    process.exit(1)
  })
}

export { importFathomTranscripts }
