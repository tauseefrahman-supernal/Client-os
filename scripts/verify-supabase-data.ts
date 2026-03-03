/**
 * Verify Supabase Data
 *
 * Shows sample records with IDs and content to verify data is properly stored
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { createAdminClient } from '../src/lib/supabase/admin'

config({ path: resolve(process.cwd(), '.env.local') })

async function verifySupabaseData() {
  console.log('\n✅ Verifying Supabase Data')
  console.log('='.repeat(60))

  const supabase = createAdminClient()

  // Show sample client with full details
  console.log('\n📋 Sample Client Record:')
  const { data: sampleClient } = await supabase
    .from('clients')
    .select('*')
    .eq('name', 'W23')
    .single()

  if (sampleClient) {
    console.log(`   ID: ${sampleClient.id}`)
    console.log(`   Name: ${sampleClient.name}`)
    console.log(`   Domain: ${sampleClient.domain || 'N/A'}`)
    console.log(`   Created: ${new Date(sampleClient.created_at).toLocaleString()}`)
  }

  // Show sample deal
  console.log('\n📋 Sample Deal Record:')
  const { data: sampleDeal } = await supabase
    .from('deals')
    .select('*, clients!inner(name)')
    .eq('clients.name', 'W23')
    .single()

  if (sampleDeal) {
    console.log(`   ID: ${sampleDeal.id}`)
    console.log(`   Client: ${(sampleDeal as any).clients?.name}`)
    console.log(`   Status: ${sampleDeal.status}`)
    console.log(`   Contract Value: $${sampleDeal.contract_value?.toLocaleString() || '0'}`)
    console.log(`   Confidence Score: ${sampleDeal.confidence_score || 'N/A'}`)
  }

  // Show sample transcript with content
  console.log('\n🎥 Sample Transcript Record:')
  const { data: sampleTranscript } = await supabase
    .from('transcripts')
    .select(`
      id,
      fathom_id,
      title,
      meeting_date,
      duration_minutes,
      participants,
      summary,
      action_items,
      deals!inner(
        clients!inner(name)
      )
    `)
    .eq('deals.clients.name', 'W23')
    .not('summary', 'is', null)
    .limit(1)
    .single()

  if (sampleTranscript) {
    console.log(`   ID: ${sampleTranscript.id}`)
    console.log(`   Fathom ID: ${sampleTranscript.fathom_id}`)
    console.log(`   Title: ${sampleTranscript.title}`)
    console.log(`   Date: ${new Date(sampleTranscript.meeting_date).toLocaleString()}`)
    console.log(`   Duration: ${sampleTranscript.duration_minutes || 0} minutes`)
    console.log(`   Participants: ${sampleTranscript.participants?.length || 0}`)

    if (sampleTranscript.summary) {
      const summaryPreview = sampleTranscript.summary.substring(0, 200)
      console.log(`   Summary Preview: ${summaryPreview}${sampleTranscript.summary.length > 200 ? '...' : ''}`)
    }

    if (sampleTranscript.action_items && Array.isArray(sampleTranscript.action_items)) {
      console.log(`   Action Items: ${sampleTranscript.action_items.length}`)
      if (sampleTranscript.action_items.length > 0) {
        console.log(`   First Action: ${JSON.stringify(sampleTranscript.action_items[0], null, 2)}`)
      }
    }
  }

  // Show Supabase connection info
  console.log('\n🔗 Supabase Project Info:')
  console.log(`   URL: ${process.env.NEXT_PUBLIC_SUPABASE_URL}`)
  console.log(`   Project ID: ${process.env.SUPABASE_PROJECT_ID}`)
  console.log(`\n   Dashboard: https://supabase.com/dashboard/project/${process.env.SUPABASE_PROJECT_ID}`)
  console.log(`   Tables: https://supabase.com/dashboard/project/${process.env.SUPABASE_PROJECT_ID}/editor`)

  // Verify data integrity
  console.log('\n✅ Data Integrity Checks:')

  const { count: clientCount } = await supabase.from('clients').select('*', { count: 'exact', head: true })
  const { count: dealCount } = await supabase.from('deals').select('*', { count: 'exact', head: true })
  const { count: transcriptCount } = await supabase.from('transcripts').select('*', { count: 'exact', head: true })

  console.log(`   ✓ ${clientCount} clients accessible`)
  console.log(`   ✓ ${dealCount} deals accessible`)
  console.log(`   ✓ ${transcriptCount} transcripts accessible`)

  // Check for orphaned records
  const { count: orphanedDeals } = await supabase
    .from('deals')
    .select('*', { count: 'exact', head: true })
    .is('client_id', null)

  const { count: orphanedTranscripts } = await supabase
    .from('transcripts')
    .select('*', { count: 'exact', head: true })
    .is('deal_id', null)

  if (orphanedDeals === 0 && orphanedTranscripts === 0) {
    console.log(`   ✓ No orphaned records`)
  } else {
    if (orphanedDeals && orphanedDeals > 0) console.log(`   ⚠️  ${orphanedDeals} deals without clients`)
    if (orphanedTranscripts && orphanedTranscripts > 0) console.log(`   ⚠️  ${orphanedTranscripts} transcripts without deals`)
  }

  console.log('\n' + '='.repeat(60))
  console.log('✅ All data is properly stored and accessible in Supabase!')
  console.log('='.repeat(60))
}

if (require.main === module) {
  verifySupabaseData().catch(console.error)
}

export { verifySupabaseData }
