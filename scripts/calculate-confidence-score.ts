/**
 * Calculate Confidence Score
 *
 * Analyzes transcripts and calculates scoping confidence score for a deal
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { ConfidenceScorer } from '../src/lib/ai/confidence-scorer'
import { createAdminClient } from '../src/lib/supabase/admin'

// Load environment variables
config({ path: resolve(process.cwd(), '.env.local') })

async function calculateConfidenceScore(clientName: string = 'Adam Hodson CPA') {
  console.log('\n📊 Supernal Client OS - Calculate Confidence Score')
  console.log('='.repeat(60))

  const supabase = createAdminClient()

  // Get client
  const { data: client, error: clientError } = await supabase
    .from('clients')
    .select('id, name')
    .eq('name', clientName)
    .single()

  if (clientError || !client) {
    console.error(`\n❌ Could not find client: ${clientName}`)
    process.exit(1)
  }

  console.log(`\n✅ Found client: ${client.name} (ID: ${client.id})`)

  // Get deal
  const { data: deal, error: dealError } = await supabase
    .from('deals')
    .select('id, status, confidence_score')
    .eq('client_id', client.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  if (dealError || !deal) {
    console.error(`\n❌ Could not find deal for client: ${clientName}`)
    process.exit(1)
  }

  console.log(`   Deal ID: ${deal.id}`)
  console.log(`   Current confidence score: ${deal.confidence_score || 'Not set'}`)

  // Check for transcripts
  const { data: transcripts, error: transcriptError } = await supabase
    .from('transcripts')
    .select('id, title, meeting_date')
    .eq('client_id', client.id)
    .order('meeting_date', { ascending: true })

  if (transcriptError) {
    console.error(`\n❌ Error fetching transcripts: ${transcriptError.message}`)
    process.exit(1)
  }

  if (!transcripts || transcripts.length === 0) {
    console.error(`\n❌ No transcripts found for ${clientName}`)
    console.error(`   Cannot calculate confidence score without transcript data.`)
    console.error(`\n💡 Next steps:`)
    console.error(`   1. Import Fathom transcripts using: npx tsx scripts/import-fathom-transcripts.ts`)
    console.error(`   2. Then run this script again`)
    process.exit(1)
  }

  console.log(`\n📋 Found ${transcripts.length} transcripts:`)
  transcripts.forEach((t, i) => {
    console.log(`   ${i + 1}. ${t.title} (${t.meeting_date})`)
  })

  // Calculate confidence score
  console.log(`\n🤖 Analyzing transcripts with Claude API...`)
  console.log(`   This may take 30-60 seconds...`)

  const scorer = new ConfidenceScorer()

  try {
    const score = await scorer.calculateScore(deal.id)

    // Display results
    console.log(`\n` + '='.repeat(60))
    console.log(`✅ Confidence Score Calculated!`)
    console.log(`\n📊 Overall Score: ${score.overallScore}%`)
    console.log(`   Readiness for Build: ${score.readinessForBuild.toUpperCase()}`)
    console.log(`\n📝 Summary:`)
    console.log(`   ${score.summary}`)

    if (score.majorUnknowns.length > 0) {
      console.log(`\n⚠️  Major Unknowns (${score.majorUnknowns.length}):`)
      score.majorUnknowns.forEach((unknown, i) => {
        console.log(`   ${i + 1}. ${unknown}`)
      })
    }

    // Show criteria breakdown
    console.log(`\n📋 Criteria Breakdown:`)
    const complete = score.criteriaScores.filter((cs) => cs.status === 'complete')
    const partial = score.criteriaScores.filter((cs) => cs.status === 'partial')
    const missing = score.criteriaScores.filter((cs) => cs.status === 'missing')

    console.log(`\n   ✅ Complete (${complete.length}):`)
    complete.forEach((cs) => {
      console.log(`      - ${cs.criterion.checkItem}`)
    })

    if (partial.length > 0) {
      console.log(`\n   ⚠️  Partial (${partial.length}):`)
      partial.forEach((cs) => {
        console.log(`      - ${cs.criterion.checkItem}`)
      })
    }

    if (missing.length > 0) {
      console.log(`\n   ❌ Missing (${missing.length}):`)
      missing.forEach((cs) => {
        console.log(`      - ${cs.criterion.checkItem}`)
      })
    }

    // Save to database
    console.log(`\n💾 Saving score to database...`)
    await scorer.saveScore(score)

    console.log(`\n🔗 View in app:`)
    console.log(`   http://localhost:3000/clients/${client.id}`)
    console.log('='.repeat(60))
  } catch (error: any) {
    console.error(`\n❌ Error calculating confidence score: ${error.message}`)
    console.error(error)
    process.exit(1)
  }
}

// Run if executed directly
if (require.main === module) {
  const clientName = process.argv[2] || 'Adam Hodson CPA'
  calculateConfidenceScore(clientName).catch((error) => {
    console.error('\n❌ Fatal error:', error)
    process.exit(1)
  })
}

export { calculateConfidenceScore }
