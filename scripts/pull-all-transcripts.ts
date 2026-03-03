/**
 * Pull ALL Fathom Transcripts with Full Content
 *
 * Fetches all 600 meetings with transcript text + action items,
 * upserts everything into the DB. Respects rate limits (60 req/min).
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
const RATE_LIMIT_DELAY_MS = 1100 // ~55 req/min to stay under 60 limit

// ── Helpers ────────────────────────────────────────────────────────────────

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

async function fetchPage(cursor: string | null, attempt = 0): Promise<any> {
  const url = cursor
    ? `${BASE_URL}/meetings?limit=50&include_transcript=true&include_action_items=true&cursor=${encodeURIComponent(cursor)}`
    : `${BASE_URL}/meetings?limit=50&include_transcript=true&include_action_items=true`

  const res = await fetch(url, {
    headers: { 'X-Api-Key': API_KEY, 'Content-Type': 'application/json' },
  })

  if (res.status === 429) {
    const wait = Math.pow(2, attempt) * 10000
    console.log(`\n   ⏳ Rate limited. Waiting ${wait / 1000}s...`)
    await sleep(wait)
    return fetchPage(cursor, attempt + 1)
  }

  if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`)

  const text = await res.text()
  if (!text?.trim()) return null
  return JSON.parse(text)
}

async function buildClientMap() {
  const { data: clients } = await supabase.from('clients').select('id, name')
  const { data: deals } = await supabase
    .from('deals')
    .select('id, client_id, status, created_at')
    .order('created_at', { ascending: false })

  const map = new Map<string, { dealId: string }>()

  for (const client of clients || []) {
    const clientDeals = (deals || []).filter(d => d.client_id === client.id)
    // Prefer active delivery deal; fall back to most recent
    const best =
      clientDeals.find(d => ['discovery', 'build', 'testing', 'hypercare'].includes(d.status)) ||
      clientDeals[0]
    if (!best) continue

    const entry = { dealId: best.id }
    const variants = [
      client.name.toLowerCase(),
      client.name.replace(/\s*[-–]\s*Phase\s*\d+/i, '').trim().toLowerCase(),
      client.name.split(/\s/)[0].toLowerCase(),
    ]
    for (const v of variants) {
      if (v.length > 2 && !map.has(v)) map.set(v, entry)
    }
  }

  return map
}

function findClient(title: string, map: Map<string, { dealId: string }>) {
  const lower = title.toLowerCase()
  for (const [key, value] of map) {
    if (lower.includes(key)) return value
  }
  return null
}

function buildFullText(transcript: any[] | null): string | null {
  if (!Array.isArray(transcript) || transcript.length === 0) return null
  return transcript
    .map(seg => `[${seg.timestamp}] ${seg.speaker?.display_name || 'Unknown'}: ${seg.text}`)
    .join('\n\n')
}

function buildActionItems(items: any[] | null) {
  if (!Array.isArray(items)) return []
  return items.map(item => ({
    description: item.description,
    assignee: item.assignee?.name || null,
    completed: item.completed,
    timestamp: item.recording_timestamp || null,
  }))
}

// ── Main ───────────────────────────────────────────────────────────────────

async function pullAll() {
  console.log('\n📥 Full Fathom Transcript Pull')
  console.log('='.repeat(60))

  if (!API_KEY) { console.error('❌ FATHOM_API_KEY not set'); process.exit(1) }

  // Load existing records
  const { data: existing } = await supabase
    .from('transcripts')
    .select('id, fathom_id, full_text, summary, action_items')

  const byFathomId = new Map((existing || []).map(t => [t.fathom_id, t]))
  console.log(`\n📊 Existing in DB: ${byFathomId.size} transcripts`)

  // Build client→deal map
  const clientMap = await buildClientMap()
  console.log(`📋 Client map: ${clientMap.size} name variants`)

  // Fetch all pages
  console.log('\n⬇️  Fetching all meetings from Fathom...\n')
  const allMeetings: any[] = []
  let cursor: string | null = null
  let page = 0
  let fetchErrors = 0

  do {
    page++
    try {
      const data = await fetchPage(cursor)
      if (!data) { console.log(`\n   Page ${page}: empty response, done.`); break }

      const items: any[] = data.items || []
      allMeetings.push(...items)
      cursor = data.next_cursor || null

      process.stdout.write(`\r   Page ${page}: ${items.length} meetings (total: ${allMeetings.length})`)

      // Respect rate limit
      if (cursor) await sleep(RATE_LIMIT_DELAY_MS)
    } catch (err: any) {
      console.log(`\n   ❌ Page ${page}: ${err.message}`)
      if (++fetchErrors >= 3) { console.log('   Too many errors, stopping.'); break }
      await sleep(5000)
    }
  } while (cursor)

  console.log(`\n\n✅ Fetched ${allMeetings.length} meetings total`)

  // Process meetings
  let inserted = 0, updated = 0, skipped = 0, noClient = 0, internal = 0, errors = 0

  console.log('\n💾 Processing and storing...\n')

  for (let i = 0; i < allMeetings.length; i++) {
    const meeting = allMeetings[i]
    try {
      const fathomId = String(meeting.recording_id)

      // Skip internal-only
      if (meeting.calendar_invitees_domains_type === 'only_internal') {
        internal++
        continue
      }

      const fullText = buildFullText(meeting.transcript)
      const actionItems = buildActionItems(meeting.action_items)
      const summary = meeting.default_summary?.markdown_formatted || null
      const participants = (meeting.calendar_invitees || []).map((p: any) => p.name || p.email)

      let durationMinutes = 0
      if (meeting.recording_start_time && meeting.recording_end_time) {
        durationMinutes = Math.max(
          0,
          Math.floor(
            (new Date(meeting.recording_end_time).getTime() -
              new Date(meeting.recording_start_time).getTime()) / 60000
          )
        )
      }

      const existing = byFathomId.get(fathomId)

      if (existing) {
        // Update if we now have new content
        const hasNewFullText = fullText && !existing.full_text
        const hasNewSummary = summary && !existing.summary
        const hasNewActions = actionItems.length > 0 &&
          (!existing.action_items || (existing.action_items as any[]).length === 0)

        if (hasNewFullText || hasNewSummary || hasNewActions) {
          const { error } = await supabase
            .from('transcripts')
            .update({
              ...(hasNewFullText ? { full_text: fullText } : {}),
              ...(hasNewSummary ? { summary } : {}),
              ...(hasNewActions ? { action_items: actionItems } : {}),
              processed_at: new Date().toISOString(),
            })
            .eq('id', existing.id)

          if (error) throw error
          updated++
        } else {
          skipped++
        }
      } else {
        // Find client match for new meetings
        const match = findClient(meeting.title || '', clientMap)
        if (!match?.dealId) { noClient++; continue }

        const { error } = await supabase
          .from('transcripts')
          .insert({
            deal_id: match.dealId,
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
          if (error.code === '23505') { skipped++; continue }
          throw error
        }
        inserted++
      }
    } catch (err: any) {
      errors++
      if (errors <= 5) console.log(`\n   ❌ "${meeting.title}": ${err.message}`)
    }

    // Progress every 50
    if ((i + 1) % 50 === 0) {
      process.stdout.write(
        `\r   Processed ${i + 1}/${allMeetings.length} | ✅ ${inserted} new | 🔄 ${updated} updated`
      )
    }
  }

  // ── Final stats ────────────────────────────────────────────────────────────
  const { data: final } = await supabase
    .from('transcripts')
    .select(`
      id, full_text, summary,
      deals!inner(clients!inner(name))
    `)

  const total = final?.length || 0
  const withText = final?.filter(t => t.full_text).length || 0
  const withSummary = final?.filter(t => t.summary).length || 0

  const countMap = new Map<string, number>()
  for (const t of final || []) {
    const name = (t as any).deals?.clients?.name || 'Unknown'
    countMap.set(name, (countMap.get(name) || 0) + 1)
  }

  console.log('\n\n' + '='.repeat(60))
  console.log('✅ PULL COMPLETE')
  console.log('='.repeat(60))
  console.log(`\n📊 Run results:`)
  console.log(`   Fetched from Fathom:        ${allMeetings.length}`)
  console.log(`   ✅ Inserted (new):          ${inserted}`)
  console.log(`   🔄 Updated (new content):   ${updated}`)
  console.log(`   ⏭️  Skipped (no change):    ${skipped}`)
  console.log(`   🏢 Skipped (internal only): ${internal}`)
  console.log(`   ❓ No client match:          ${noClient}`)
  console.log(`   ❌ Errors:                  ${errors}`)
  console.log(`\n📋 DB totals:`)
  console.log(`   Total transcripts:  ${total}`)
  console.log(`   With full text:     ${withText} (${Math.round(withText / total * 100)}%)`)
  console.log(`   With AI summary:    ${withSummary} (${Math.round(withSummary / total * 100)}%)`)
  console.log(`\n📈 By client:`)
  const sorted = [...countMap.entries()].sort((a, b) => b[1] - a[1])
  for (const [name, count] of sorted) {
    const bar = '█'.repeat(Math.round(count / 2))
    console.log(`   ${name.padEnd(28)} ${String(count).padStart(3)}  ${bar}`)
  }
  console.log('='.repeat(60))
}

pullAll().catch(err => {
  console.error('\n❌ Fatal:', err.message)
  process.exit(1)
})
