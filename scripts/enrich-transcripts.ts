/**
 * Enrich Transcripts with Full Content
 *
 * Fetches full transcript text from Fathom API for all existing transcripts
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { createAdminClient } from '../src/lib/supabase/admin'

config({ path: resolve(process.cwd(), '.env.local') })

interface TranscriptSegment {
  speaker: {
    display_name: string
    matched_calendar_invitee_email?: string
  }
  text: string
  timestamp: string
}

async function enrichTranscripts() {
  console.log('\n📥 Enriching Transcripts with Full Content')
  console.log('='.repeat(60))

  const supabase = createAdminClient()
  const apiKey = process.env.FATHOM_API_KEY
  const baseUrl = process.env.FATHOM_API_URL || 'https://api.fathom.ai/external/v1'

  if (!apiKey) {
    console.error('\n❌ FATHOM_API_KEY not found')
    process.exit(1)
  }

  // Get all transcripts that need content
  const { data: transcripts, error } = await supabase
    .from('transcripts')
    .select('id, fathom_id, title')
    .or('full_text.is.null,summary.is.null')
    .order('meeting_date', { ascending: false })
    .limit(50) // Process 50 at a time

  if (error) {
    console.error('\n❌ Error fetching transcripts:', error.message)
    process.exit(1)
  }

  if (!transcripts || transcripts.length === 0) {
    console.log('\n✅ All transcripts already have content!')
    process.exit(0)
  }

  console.log(`\n📋 Found ${transcripts.length} transcripts to enrich`)
  console.log('   Fetching from Fathom API...\n')

  let updated = 0
  let errors = 0
  let skipped = 0

  for (const transcript of transcripts) {
    try {
      if (!transcript.fathom_id) {
        skipped++
        continue
      }

      // Fetch transcript from Fathom
      const transcriptUrl = `${baseUrl}/recordings/${transcript.fathom_id}/transcript`

      const response = await fetch(transcriptUrl, {
        headers: {
          'X-Api-Key': apiKey,
        },
      })

      if (!response.ok) {
        if (response.status === 404) {
          console.log(`   ⏭️  Skipped: ${transcript.title.substring(0, 50)}... (not found)`)
          skipped++
          continue
        }
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const data = await response.json()
      const segments: TranscriptSegment[] = data.transcript || []

      if (segments.length === 0) {
        console.log(`   ⏭️  Skipped: ${transcript.title.substring(0, 50)}... (empty)`)
        skipped++
        continue
      }

      // Build full text from segments
      const fullText = segments
        .map(seg => {
          const speaker = seg.speaker?.display_name || 'Unknown'
          const timestamp = seg.timestamp || '00:00:00'
          return `[${timestamp}] ${speaker}: ${seg.text}`
        })
        .join('\n\n')

      // Generate a simple summary (first 500 chars)
      const summary = fullText.length > 500
        ? fullText.substring(0, 500) + '...'
        : fullText

      // Update database
      await supabase
        .from('transcripts')
        .update({
          full_text: fullText,
          summary: transcript.summary || summary, // Keep existing summary if present
        })
        .eq('id', transcript.id)

      updated++
      console.log(`   ✅ ${updated}/${transcripts.length}: ${transcript.title.substring(0, 50)}...`)

      // Rate limiting - wait 200ms between requests
      await new Promise(resolve => setTimeout(resolve, 200))

    } catch (error: any) {
      errors++
      console.error(`   ❌ ${transcript.title.substring(0, 50)}... - ${error.message}`)
    }
  }

  console.log('\n' + '='.repeat(60))
  console.log('✅ Transcript Enrichment Complete!')
  console.log(`\n📊 Results:`)
  console.log(`   Total processed: ${transcripts.length}`)
  console.log(`   Successfully enriched: ${updated}`)
  console.log(`   Skipped: ${skipped}`)
  console.log(`   Errors: ${errors}`)

  if (transcripts.length === 50) {
    console.log(`\n💡 Note: Processed 50 transcripts. Run again to process more.`)
  }

  console.log('='.repeat(60))
}

if (require.main === module) {
  enrichTranscripts().catch((error) => {
    console.error('\n❌ Fatal error:', error)
    process.exit(1)
  })
}

export { enrichTranscripts }
