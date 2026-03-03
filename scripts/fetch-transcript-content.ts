/**
 * Fetch Missing Transcript Content from Fathom
 *
 * Downloads full transcript text and summaries for existing transcripts
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { createAdminClient } from '../src/lib/supabase/admin'

config({ path: resolve(process.cwd(), '.env.local') })

async function fetchTranscriptContent() {
  console.log('\n📥 Fetching Transcript Content from Fathom')
  console.log('='.repeat(60))

  const supabase = createAdminClient()
  const apiKey = process.env.FATHOM_API_KEY
  const baseUrl = process.env.FATHOM_API_URL || 'https://api.fathom.ai/external/v1'

  // Get transcripts without content
  const { data: transcripts } = await supabase
    .from('transcripts')
    .select('id, fathom_id, title')
    .is('summary', null)
    .limit(20) // Process 20 at a time

  if (!transcripts || transcripts.length === 0) {
    console.log('\n✅ All transcripts have content!')
    return
  }

  console.log(`\n📋 Found ${transcripts.length} transcripts without content`)
  console.log('   Fetching from Fathom API...\n')

  let updated = 0
  let errors = 0

  for (const transcript of transcripts) {
    try {
      // Fetch meeting details with transcript
      const response = await fetch(`${baseUrl}/meetings/${transcript.fathom_id}`, {
        headers: {
          'X-Api-Key': apiKey!,
          'Content-Type': 'application/json',
        },
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      const meeting = await response.json()

      // Build full text from transcript segments
      let fullText = ''
      if (meeting.transcript && Array.isArray(meeting.transcript)) {
        fullText = meeting.transcript
          .map((seg: any) => {
            const speaker = seg.speaker?.display_name || 'Unknown'
            const timestamp = seg.timestamp || '00:00:00'
            return `[${timestamp}] ${speaker}: ${seg.text}`
          })
          .join('\n\n')
      }

      // Get summary
      const summary = meeting.default_summary?.markdown_formatted || null

      // Update database
      if (fullText || summary) {
        await supabase
          .from('transcripts')
          .update({
            full_text: fullText || null,
            summary: summary,
          })
          .eq('id', transcript.id)

        updated++
        console.log(`   ✅ ${updated}/${transcripts.length}: ${transcript.title.substring(0, 50)}...`)
      }
    } catch (error: any) {
      errors++
      console.error(`   ❌ Error: ${transcript.title.substring(0, 50)}...`)
    }

    // Rate limiting - wait 100ms between requests
    await new Promise(resolve => setTimeout(resolve, 100))
  }

  console.log('\n' + '='.repeat(60))
  console.log('✅ Content Fetch Complete!')
  console.log(`\n📊 Results:`)
  console.log(`   Updated: ${updated}`)
  console.log(`   Errors: ${errors}`)

  if (transcripts.length === 20) {
    console.log(`\n💡 Note: Only processed 20 transcripts.`)
    console.log(`   Run this script again to fetch more.`)
  }

  console.log('='.repeat(60))
}

if (require.main === module) {
  fetchTranscriptContent().catch(console.error)
}

export { fetchTranscriptContent }
