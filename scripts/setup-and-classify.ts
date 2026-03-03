/**
 * Setup Classification Schema and Classify Transcripts
 *
 * Handles schema setup automatically, then classifies transcripts
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { createAdminClient } from '../src/lib/supabase/admin'

config({ path: resolve(process.cwd(), '.env.local') })

async function setupAndClassify() {
  console.log('\n🚀 Setup & Classify Transcripts')
  console.log('='.repeat(60))

  const supabase = createAdminClient()

  // Step 1: Check if columns exist
  console.log('\n📋 Checking database schema...')

  const { data: testQuery, error: testError } = await supabase
    .from('transcripts')
    .select('transcript_type')
    .limit(1)

  if (testError && testError.message.includes('transcript_type')) {
    console.log('\n⚠️  Classification columns not found!')
    console.log('\n📝 Please run this SQL in Supabase first:')
    console.log('   https://supabase.com/dashboard/project/chgkhaxogaipafngvjqx/sql/new')
    console.log('\n' + '-'.repeat(60))
    console.log(`
-- Create enum for transcript types
CREATE TYPE transcript_type AS ENUM (
  'client_delivery',
  'sales',
  'internal',
  'internal_client'
);

-- Add classification columns
ALTER TABLE transcripts
ADD COLUMN transcript_type transcript_type,
ADD COLUMN classification_confidence INTEGER,
ADD COLUMN is_client_facing BOOLEAN DEFAULT false,
ADD COLUMN auto_classified BOOLEAN DEFAULT false;

-- Create indexes
CREATE INDEX idx_transcripts_type ON transcripts(transcript_type);
CREATE INDEX idx_transcripts_client_facing ON transcripts(is_client_facing);
`)
    console.log('-'.repeat(60))
    console.log('\n❌ Cannot proceed without schema changes.')
    console.log('   After running the SQL, run this script again.')
    process.exit(1)
  }

  console.log('✅ Schema is ready!')

  // Step 2: Classify transcripts
  console.log('\n🤖 Starting classification...')

  const { default: Anthropic } = await import('@anthropic-ai/sdk')
  const anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
  })

  // Get unclassified transcripts
  const { data: transcripts, error } = await supabase
    .from('transcripts')
    .select('id, title, participants, summary, deal_id')
    .is('transcript_type', null)
    .limit(50) // Process 50 at a time

  if (error) {
    console.error('\n❌ Error fetching transcripts:', error.message)
    process.exit(1)
  }

  if (!transcripts || transcripts.length === 0) {
    console.log('\n✅ All transcripts are already classified!')
    process.exit(0)
  }

  console.log(`\n   Found ${transcripts.length} unclassified transcripts`)

  let classified = 0
  let errors = 0

  // Classify each transcript
  for (const transcript of transcripts) {
    try {
      const prompt = `Classify this meeting into ONE category:

1. client_delivery - Weekly client calls, implementation discussions (client present)
2. sales - Pre-sale discovery, scoping with prospects (prospect present)
3. internal - Supernal team meetings (no external participants)
4. internal_client - Internal discussions ABOUT a client (client not present)

Meeting:
Title: ${transcript.title}
Participants: ${transcript.participants?.join(', ') || 'None'}
${transcript.summary ? `Summary: ${transcript.summary.substring(0, 300)}` : ''}

Rules:
- Look for @getsupernal.ai vs external emails in participants
- "Weekly" + external = client_delivery
- "Sync" + internal only = internal
- Client name in title but no external = internal_client

Respond ONLY with JSON:
{"type": "client_delivery"|"sales"|"internal"|"internal_client", "is_client_facing": true|false, "confidence": 0-100}`

      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 256,
        messages: [{ role: 'user', content: prompt }],
      })

      const text = response.content[0].type === 'text' ? response.content[0].text : ''
      const jsonMatch = text.match(/\{[\s\S]*\}/)

      if (!jsonMatch) {
        throw new Error('No JSON in response')
      }

      const result = JSON.parse(jsonMatch[0])

      // Update transcript
      await supabase
        .from('transcripts')
        .update({
          transcript_type: result.type,
          is_client_facing: result.is_client_facing,
          classification_confidence: result.confidence,
          auto_classified: true,
        })
        .eq('id', transcript.id)

      classified++
      console.log(`   ✅ ${classified}/${transcripts.length}: ${transcript.title.substring(0, 50)}... → ${result.type}`)
    } catch (error: any) {
      errors++
      console.error(`   ❌ Error: ${transcript.title.substring(0, 50)}...`)
    }
  }

  console.log('\n' + '='.repeat(60))
  console.log('✅ Classification Complete!')
  console.log(`\n📊 Results:`)
  console.log(`   Classified: ${classified}`)
  console.log(`   Errors: ${errors}`)

  if (transcripts.length === 50) {
    console.log(`\n💡 Note: Only processed 50 transcripts.`)
    console.log(`   Run this script again to classify more.`)
  }

  console.log('='.repeat(60))
}

if (require.main === module) {
  setupAndClassify().catch(console.error)
}
