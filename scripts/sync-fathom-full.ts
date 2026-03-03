/**
 * Full Fathom Sync
 *
 * - Fetches ALL meetings from Fathom with retry logic
 * - Inserts new transcripts (with summary + full text if available)
 * - Updates existing transcripts that now have summary/full_text
 * - Maps meetings to clients by title keyword matching
 * - Skips internal-only meetings (only_internal domain type)
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { createClient } from '@supabase/supabase-js'

config({ path: resolve(process.cwd(), '.env.local') })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const API_KEY = process.env.FATHOM_API_KEY!
const BASE_URL = process.env.FATHOM_API_URL || 'https://api.fathom.ai/external/v1'

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function fetchWithRetry(url: string, retries = 3): Promise<any> {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'X-Api-Key': API_KEY, 'Content-Type': 'application/json' },
      })

      if (res.status === 429) {
        // Rate limited — wait and retry
        const wait = (i + 1) * 5000
        console.log(`   ⏳ Rate limited. Waiting ${wait / 1000}s...`)
        await new Promise(r => setTimeout(r, wait))
        continue
      }

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`)
      }

      const text = await res.text()
      if (!text || text.trim() === '') return null

      return JSON.parse(text)
    } catch (err: any) {
      if (i === retries - 1) throw err
      console.log(`   ⚠️  Retry ${i + 1}/${retries}: ${err.message}`)
      await new Promise(r => setTimeout(r, 2000 * (i + 1)))
    }
  }
}

// Build a fuzzy mapping: client name variants → {clientId, dealId}
async function buildClientMap() {
  const { data: clients } = await supabase
    .from('clients')
    .select('id, name')

  const { data: deals } = await supabase
    .from('deals')
    .select('id, client_id, status, created_at')
    .order('created_at', { ascending: false })

  const map = new Map<string, { clientId: string; dealId: string | null }>()

  for (const client of clients || []) {
    // Find the best deal for this client (active delivery > contracted > latest)
    const clientDeals = (deals || []).filter(d => d.client_id === client.id)
    const activeDeal = clientDeals.find(d =>
      ['discovery', 'build', 'testing', 'hypercare'].includes(d.status)
    ) || clientDeals[0] || null

    const entry = { clientId: client.id, dealId: activeDeal?.id || null }

    // Register multiple name variants
    const variants = [
      client.name,
      client.name.toLowerCase(),
      // Strip "Phase - X" suffix
      client.name.replace(/\s*[-–]\s*Phase\s*\d+/i, '').trim(),
      // First word only (e.g., "Heritage" from "Heritage Phase - 2")
      client.name.split(/\s/)[0],
    ]

    for (const v of variants) {
      if (v && !map.has(v.toLowerCase())) {
        map.set(v.toLowerCase(), entry)
      }
    }
  }

  return map
}

function findClient(title: string, map: Map<string, { clientId: string; dealId: string | null }>) {
  const lower = title.toLowerCase()
  for (const [key, value] of map) {
    if (lower.includes(key)) return value
  }
  return null
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function sync() {
  console.log('\n🔄 Fathom Full Sync')
  console.log('='.repeat(60))
  console.log(`API: ${BASE_URL}`)

  if (!API_KEY) {
    console.error('❌ FATHOM_API_KEY not set')
    process.exit(1)
  }

  // Load existing fathom_ids so we know what's already in DB
  const { data: existing } = await supabase
    .from('transcripts')
    .select('id, fathom_id, summary, full_text')

  const existingById = new Map(
    (existing || []).map(t => [t.fathom_id, t])
  )

  console.log(`\n📊 Current DB: ${existing?.length || 0} transcripts`)

  // Build client map
  const clientMap = await buildClientMap()
  console.log(`📋 Client map: ${clientMap.size} name variants for ${(await supabase.from('clients').select('id')).data?.length} clients`)

  // Fetch all meetings
  let allMeetings: any[] = []
  let cursor: string | null = null
  let page = 0
  let fetchErrors = 0

  console.log('\n⬇️  Fetching meetings from Fathom...\n')

  do {
    page++
    const url = cursor
      ? `${BASE_URL}/meetings?limit=50&cursor=${encodeURIComponent(cursor)}`
      : `${BASE_URL}/meetings?limit=50`

    try {
      const data = await fetchWithRetry(url)
      if (!data) {
        console.log(`   Page ${page}: empty response, stopping`)
        break
      }

      const items = data.items || []
      allMeetings.push(...items)
      cursor = data.next_cursor || null

      process.stdout.write(`\r   Fetched ${allMeetings.length} meetings (page ${page})...`)
    } catch (err: any) {
      console.log(`\n   ❌ Page ${page} failed: ${err.message}`)
      fetchErrors++
      if (fetchErrors >= 3) {
        console.log('   Too many fetch errors, stopping pagination.')
        break
      }
      cursor = null // stop on error
    }
  } while (cursor)

  console.log(`\n\n✅ Total meetings fetched: ${allMeetings.length}`)

  // Process meetings
  let inserted = 0
  let updated = 0
  let skipped = 0
  let noClient = 0
  let internal = 0
  let errors = 0

  console.log('\n🔀 Processing meetings...\n')

  for (const meeting of allMeetings) {
    try {
      const fathomId = String(meeting.recording_id)

      // Skip internal-only meetings (no external participants)
      if (meeting.calendar_invitees_domains_type === 'only_internal') {
        internal++
        continue
      }

      // Find client match
      const clientMatch = findClient(meeting.title || '', clientMap)
      if (!clientMatch?.dealId) {
        noClient++
        continue
      }

      // Build transcript text
      const fullText = Array.isArray(meeting.transcript) && meeting.transcript.length > 0
        ? meeting.transcript
            .map((seg: any) => `[${seg.timestamp}] ${seg.speaker?.display_name || 'Unknown'}: ${seg.text}`)
            .join('\n\n')
        : null

      const summary = meeting.default_summary?.markdown_formatted || null

      const actionItems = Array.isArray(meeting.action_items)
        ? meeting.action_items.map((item: any) => ({
            description: item.description,
            assignee: item.assignee?.name || null,
            completed: item.completed,
            timestamp: item.recording_timestamp || null,
          }))
        : []

      let durationMinutes = 0
      if (meeting.recording_start_time && meeting.recording_end_time) {
        const start = new Date(meeting.recording_start_time).getTime()
        const end = new Date(meeting.recording_end_time).getTime()
        durationMinutes = Math.max(0, Math.floor((end - start) / 1000 / 60))
      }

      const participants = (meeting.calendar_invitees || []).map((p: any) => p.name || p.email)

      const existing = existingById.get(fathomId)

      if (existing) {
        // Update if we now have summary or full_text that was missing before
        const needsUpdate =
          (!existing.summary && summary) ||
          (!existing.full_text && fullText)

        if (needsUpdate) {
          const { error } = await supabase
            .from('transcripts')
            .update({
              summary: summary ?? existing.summary,
              full_text: fullText ?? existing.full_text,
              action_items: actionItems.length > 0 ? actionItems : undefined,
              processed_at: new Date().toISOString(),
            })
            .eq('id', existing.id)

          if (error) throw error
          updated++
        } else {
          skipped++
        }
      } else {
        // Insert new transcript
        const { error } = await supabase
          .from('transcripts')
          .insert({
            deal_id: clientMatch.dealId,
            fathom_id: fathomId,
            title: meeting.title,
            meeting_date: meeting.recording_start_time || meeting.created_at,
            duration_minutes: durationMinutes,
            participants,
            full_text: fullText,
            summary,
            action_items: actionItems,
            client_match_confidence: 85,
            processed_at: new Date().toISOString(),
          })

        if (error) {
          if (error.code === '23505') {
            skipped++ // Duplicate fathom_id
          } else {
            throw error
          }
        } else {
          inserted++
        }
      }
    } catch (err: any) {
      errors++
      if (errors <= 5) console.log(`   ❌ Error on "${meeting.title}": ${err.message}`)
    }
  }

  // Final summary
  console.log('\n' + '='.repeat(60))
  console.log('✅ SYNC COMPLETE')
  console.log('='.repeat(60))
  console.log(`\n📊 Results:`)
  console.log(`   Total fetched from Fathom:  ${allMeetings.length}`)
  console.log(`   ✅ Inserted (new):          ${inserted}`)
  console.log(`   🔄 Updated (got content):   ${updated}`)
  console.log(`   ⏭️  Skipped (no change):    ${skipped}`)
  console.log(`   🏢 Skipped (internal only): ${internal}`)
  console.log(`   ❓ No client match:          ${noClient}`)
  console.log(`   ❌ Errors:                  ${errors}`)

  // Final DB count by client
  const { data: final } = await supabase
    .from('transcripts')
    .select(`deal_id, deals!inner(clients!inner(name))`)

  const countMap = new Map<string, number>()
  for (const t of final || []) {
    const name = (t as any).deals?.clients?.name || 'Unknown'
    countMap.set(name, (countMap.get(name) || 0) + 1)
  }

  console.log(`\n📋 Transcripts by client (total: ${final?.length}):`)
  const sorted = [...countMap.entries()].sort((a, b) => b[1] - a[1])
  for (const [name, count] of sorted) {
    console.log(`   ${name}: ${count}`)
  }
  console.log('='.repeat(60))
}

sync().catch(err => {
  console.error('\n❌ Fatal:', err.message)
  process.exit(1)
})
