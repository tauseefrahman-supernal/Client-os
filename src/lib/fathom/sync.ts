/**
 * Fathom Transcript Sync Service
 * Syncs transcripts from Fathom and maps them to clients
 */

import { FathomClient } from './client'
import { createAdminClient } from '../supabase/admin'
import type { FathomRecording } from './types'

export interface TranscriptSyncOptions {
  since?: Date
  clientMappings?: Record<string, string> // client name -> client ID
  contactNameMappings?: Record<string, string> // contact name -> client name
  dryRun?: boolean
}

export interface SyncResult {
  total: number
  imported: number
  skipped: number
  errors: number
  unmapped: Array<{ recording: FathomRecording; reason: string }>
}

export class TranscriptSyncService {
  private fathom: FathomClient
  private supabase: ReturnType<typeof createAdminClient>

  constructor() {
    this.fathom = new FathomClient()
    this.supabase = createAdminClient()
  }

  /**
   * Sync all transcripts from Fathom
   */
  async syncTranscripts(options: TranscriptSyncOptions = {}): Promise<SyncResult> {
    const { since, clientMappings = {}, contactNameMappings = {}, dryRun = false } = options

    console.log('\\n🎥 Syncing Fathom transcripts...')
    if (dryRun) {
      console.log('   🔍 DRY RUN MODE')
    }

    const result: SyncResult = {
      total: 0,
      imported: 0,
      skipped: 0,
      errors: 0,
      unmapped: [],
    }

    try {
      // Fetch recordings from Fathom
      const recordings = await this.fathom.listRecordings({
        since: since?.toISOString(),
        limit: 100,
      })

      result.total = recordings.length
      console.log(`   Found ${recordings.length} recordings`)

      for (const recording of recordings) {
        try {
          // Check if already imported
          const { data: existing } = await this.supabase
            .from('transcripts')
            .select('id')
            .eq('fathom_id', String(recording.recording_id))
            .single()

          if (existing) {
            result.skipped++
            console.log(`   ⏭️  Skipped (already imported): ${recording.title}`)
            continue
          }

          // Calculate duration
          let durationMinutes = 0
          if (recording.recording_start_time && recording.recording_end_time) {
            const start = new Date(recording.recording_start_time).getTime()
            const end = new Date(recording.recording_end_time).getTime()
            durationMinutes = Math.floor((end - start) / 1000 / 60)
          }

          // Map to client/deal
          const dealId = await this.mapRecordingToDeal(
            recording,
            clientMappings,
            contactNameMappings
          )

          if (!dealId) {
            result.unmapped.push({
              recording,
              reason: 'Could not map to any client',
            })
            console.log(`   ⚠️  Unmapped: ${recording.title}`)
            continue
          }

          if (dryRun) {
            console.log(`   ✓ Would import: ${recording.title} → Deal ${dealId}`)
            result.imported++
            continue
          }

          // Import transcript (use existing data from the meeting object if available)
          const { error } = await (this.supabase as any).from('transcripts').insert({
            deal_id: dealId,
            title: recording.title,
            meeting_date: recording.created_at,
            duration_minutes: durationMinutes,
            participants: recording.calendar_invitees?.map(p => p.name) || [],
            full_text: recording.transcript || null,
            summary: recording.default_summary || null,
            action_items: recording.action_items || null,
            fathom_id: String(recording.recording_id),
          })

          if (error) {
            throw error
          }

          result.imported++
          console.log(`   ✅ Imported: ${recording.title}`)
        } catch (error: any) {
          result.errors++
          console.error(`   ❌ Error processing ${recording.title}:`, error.message)
        }
      }

      // Print summary
      console.log('\\n📊 Sync Summary:')
      console.log(`   Total recordings: ${result.total}`)
      console.log(`   Imported: ${result.imported}`)
      console.log(`   Skipped (already exist): ${result.skipped}`)
      console.log(`   Unmapped: ${result.unmapped.length}`)
      console.log(`   Errors: ${result.errors}`)

      if (result.unmapped.length > 0) {
        console.log('\\n⚠️  Unmapped recordings:')
        result.unmapped.forEach((u, i) => {
          console.log(`   ${i + 1}. ${u.recording.title}`)
          console.log(`      Participants: ${u.recording.calendar_invitees?.map(p => p.name).join(', ') || 'None'}`)
        })
      }
    } catch (error: any) {
      console.error('❌ Sync failed:', error.message)
      throw error
    }

    return result
  }

  /**
   * Map a recording to a deal based on title/participants
   */
  private async mapRecordingToDeal(
    recording: FathomRecording,
    clientMappings: Record<string, string>,
    contactNameMappings: Record<string, string>
  ): Promise<string | null> {
    // Strategy 1: Check title for client names
    for (const [clientName, clientId] of Object.entries(clientMappings)) {
      if (recording.title.toLowerCase().includes(clientName.toLowerCase())) {
        return await this.getActiveDealForClient(clientId)
      }
    }

    // Strategy 2: Check participants for known contacts
    for (const participant of recording.calendar_invitees || []) {
      const clientName = contactNameMappings[participant.name]
      if (clientName) {
        const clientId = clientMappings[clientName]
        if (clientId) {
          return await this.getActiveDealForClient(clientId)
        }
      }
    }

    // Strategy 3: Fuzzy match on client names in Supabase
    const { data: clients } = await (this.supabase as any)
      .from('clients')
      .select('id, name')

    if (clients) {
      for (const client of clients) {
        if (recording.title.toLowerCase().includes(client.name.toLowerCase())) {
          return await this.getActiveDealForClient(client.id)
        }
      }
    }

    return null
  }

  /**
   * Get the most recent active deal for a client
   */
  private async getActiveDealForClient(clientId: string): Promise<string | null> {
    const { data } = await (this.supabase as any)
      .from('deals')
      .select('id')
      .eq('client_id', clientId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    return data?.id || null
  }
}

/**
 * Create sync service instance
 */
export function createTranscriptSyncService(): TranscriptSyncService {
  return new TranscriptSyncService()
}
