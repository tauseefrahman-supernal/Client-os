/**
 * Full Fathom Import - All Historical Data
 *
 * Imports ALL Fathom transcripts (no date filter) with full transcript data,
 * action items, and all available metadata.
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { createAdminClient } from '../src/lib/supabase/admin'

// Load environment variables
config({ path: resolve(process.cwd(), '.env.local') })

interface FathomMeeting {
  recording_id: number
  title: string
  meeting_title: string
  url: string
  share_url?: string
  created_at: string
  scheduled_start_time?: string
  scheduled_end_time?: string
  recording_start_time?: string
  recording_end_time?: string
  calendar_invitees_domains_type?: string
  transcript_language?: string
  calendar_invitees: Array<{
    name: string
    email: string
    email_domain: string
    is_external: boolean
    matched_speaker_display_name?: string
  }>
  recorded_by?: {
    name: string
    email: string
    email_domain: string
    team?: string
  }
  transcript?: Array<{
    speaker: {
      display_name: string
      matched_calendar_invitee_email?: string
    }
    text: string
    timestamp: string
  }>
  default_summary?: {
    template_name: string
    markdown_formatted: string
  }
  action_items?: Array<{
    description: string
    user_generated: boolean
    completed: boolean
    recording_timestamp?: string
    recording_playback_url?: string
    assignee?: {
      name: string
      email: string
      team?: string
    }
  }>
}

async function importFathomFull() {
  console.log('\n🎥 Supernal Client OS - Full Fathom Import (All Data)')
  console.log('='.repeat(60))

  const supabase = createAdminClient()
  const apiKey = process.env.FATHOM_API_KEY
  const baseUrl = process.env.FATHOM_API_URL || 'https://api.fathom.ai/external/v1'

  if (!apiKey) {
    console.error('\n❌ FATHOM_API_KEY not found in .env.local')
    process.exit(1)
  }

  // Get all clients for mapping
  const { data: clients } = await supabase
    .from('clients')
    .select('id, name')

  if (!clients) {
    console.error('\n❌ Could not fetch clients')
    process.exit(1)
  }

  console.log(`\n✅ Found ${clients.length} clients in database`)

  // Build client mappings
  const clientMappings: Record<string, string> = {}
  clients.forEach(client => {
    clientMappings[client.name] = client.id
    clientMappings[client.name.toLowerCase()] = client.id
    const shortName = client.name.split(/[-–]|\bPhase\b/i)[0].trim()
    if (shortName !== client.name) {
      clientMappings[shortName] = client.id
      clientMappings[shortName.toLowerCase()] = client.id
    }
  })

  let totalFetched = 0
  let imported = 0
  let skipped = 0
  let unmapped = 0
  let errors = 0
  let nextCursor: string | null = null

  console.log(`\n🔄 Fetching ALL meetings from Fathom (with pagination)...\n`)

  do {
    try {
      // Fetch meetings with pagination
      const url = nextCursor
        ? `${baseUrl}/meetings?limit=50&cursor=${encodeURIComponent(nextCursor)}`
        : `${baseUrl}/meetings?limit=50&calendar_invitees_domains_type=all`

      const response = await fetch(url, {
        headers: {
          'X-Api-Key': apiKey,
          'Content-Type': 'application/json',
        },
      })

      if (!response.ok) {
        throw new Error(`Fathom API error: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()
      const meetings: FathomMeeting[] = data.items || []
      nextCursor = data.next_cursor || null

      totalFetched += meetings.length
      console.log(`   Fetched ${meetings.length} meetings (total: ${totalFetched})...`)

      // Process each meeting
      for (const meeting of meetings) {
        try {
          // Check if already imported
          const { data: existing } = await supabase
            .from('transcripts')
            .select('id')
            .eq('fathom_id', String(meeting.recording_id))
            .single()

          if (existing) {
            skipped++
            continue
          }

          // Calculate duration
          let durationMinutes = 0
          if (meeting.recording_start_time && meeting.recording_end_time) {
            const start = new Date(meeting.recording_start_time).getTime()
            const end = new Date(meeting.recording_end_time).getTime()
            durationMinutes = Math.floor((end - start) / 1000 / 60)
          }

          // Map to client/deal
          let dealId: string | null = null

          // Try to find client in title
          for (const [clientName, clientId] of Object.entries(clientMappings)) {
            if (meeting.title.toLowerCase().includes(clientName.toLowerCase())) {
              // Get the most recent deal for this client
              const { data: deal } = await supabase
                .from('deals')
                .select('id')
                .eq('client_id', clientId)
                .order('created_at', { ascending: false })
                .limit(1)
                .single()

              if (deal) {
                dealId = deal.id
                break
              }
            }
          }

          if (!dealId) {
            unmapped++
            continue
          }

          // Build full transcript text from segments
          let fullText = ''
          if (meeting.transcript && meeting.transcript.length > 0) {
            fullText = meeting.transcript
              .map(seg => `[${seg.timestamp}] ${seg.speaker.display_name}: ${seg.text}`)
              .join('\n\n')
          }

          // Get summary
          const summary = meeting.default_summary?.markdown_formatted || null

          // Format action items for JSON storage
          const actionItems = meeting.action_items?.map(item => ({
            description: item.description,
            assignee: item.assignee?.name || null,
            completed: item.completed,
            timestamp: item.recording_timestamp || null,
          })) || []

          // Import to database
          const { error } = await supabase
            .from('transcripts')
            .insert({
              deal_id: dealId,
              fathom_id: String(meeting.recording_id),
              title: meeting.title,
              meeting_date: meeting.created_at,
              duration_minutes: durationMinutes,
              participants: meeting.calendar_invitees?.map(p => p.name) || [],
              full_text: fullText || null,
              summary: summary,
              action_items: actionItems,
              client_match_confidence: 100, // High confidence for title matches
              processed_at: new Date().toISOString(),
            })

          if (error) {
            throw error
          }

          imported++

          if (imported % 10 === 0) {
            console.log(`   ✅ Imported ${imported} transcripts...`)
          }
        } catch (error: any) {
          errors++
          console.error(`   ❌ Error: ${error.message}`)
        }
      }
    } catch (error: any) {
      console.error(`\n❌ Fetch error: ${error.message}`)
      break
    }
  } while (nextCursor)

  // Summary
  console.log(`\n` + '='.repeat(60))
  console.log(`✅ Full Import Complete!`)
  console.log(`\n📊 Results:`)
  console.log(`   Total meetings fetched: ${totalFetched}`)
  console.log(`   Successfully imported: ${imported}`)
  console.log(`   Skipped (already exist): ${skipped}`)
  console.log(`   Unmapped (no client match): ${unmapped}`)
  console.log(`   Errors: ${errors}`)

  // Show breakdown by client
  if (imported > 0) {
    console.log(`\n📈 Transcripts by client:`)

    const { data: transcripts } = await supabase
      .from('transcripts')
      .select(`
        deal_id,
        deals!inner (
          client_id,
          clients!inner (
            name
          )
        )
      `)

    if (transcripts) {
      const countsByClient = new Map<string, number>()
      transcripts.forEach((t: any) => {
        const clientName = t.deals?.clients?.name
        if (clientName) {
          countsByClient.set(clientName, (countsByClient.get(clientName) || 0) + 1)
        }
      })

      // Sort by count descending
      const sorted = Array.from(countsByClient.entries()).sort((a, b) => b[1] - a[1])
      sorted.slice(0, 20).forEach(([name, count]) => {
        console.log(`   ${name}: ${count}`)
      })

      if (sorted.length > 20) {
        console.log(`   ... and ${sorted.length - 20} more clients`)
      }
    }
  }

  console.log('='.repeat(60))
}

// Run if executed directly
if (require.main === module) {
  importFathomFull().catch((error) => {
    console.error('\n❌ Fatal error:', error)
    process.exit(1)
  })
}

export { importFathomFull }
