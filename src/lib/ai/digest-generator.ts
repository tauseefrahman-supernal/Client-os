/**
 * Weekly Digest Generator
 *
 * Automatically generates weekly summaries for clients based on transcripts
 */

import Anthropic from '@anthropic-ai/sdk'
import { createAdminClient } from '../supabase/admin'
import { subDays, startOfWeek, endOfWeek } from 'date-fns'

export interface WeeklyDigest {
  clientId: string
  clientName: string
  weekStart: string
  weekEnd: string
  summary: string
  keyPoints: string[]
  actionItems: Array<{
    description: string
    owner?: string
    priority: 'high' | 'medium' | 'low'
  }>
  risks: string[]
  progress: string
  nextSteps: string[]
  transcriptsAnalyzed: number
}

export class DigestGenerator {
  private anthropic: Anthropic

  constructor(apiKey?: string) {
    this.anthropic = new Anthropic({
      apiKey: apiKey || process.env.ANTHROPIC_API_KEY,
    })
  }

  /**
   * Generate weekly digest for a client
   */
  async generateWeeklyDigest(
    clientId: string,
    weekOffset: number = 0 // 0 = this week, 1 = last week, etc.
  ): Promise<WeeklyDigest> {
    const supabase = createAdminClient()

    // Get client info
    const { data: client } = await supabase
      .from('clients')
      .select('name')
      .eq('id', clientId)
      .single()

    if (!client) {
      throw new Error('Client not found')
    }

    // Calculate week boundaries
    const referenceDate = subDays(new Date(), weekOffset * 7)
    const weekStart = startOfWeek(referenceDate, { weekStartsOn: 1 }) // Monday
    const weekEnd = endOfWeek(referenceDate, { weekStartsOn: 1 })

    // Get transcripts for the week
    const { data: transcripts } = await supabase
      .from('transcripts')
      .select(`
        id,
        title,
        meeting_date,
        summary,
        full_text,
        action_items,
        transcript_type,
        deals!inner(client_id)
      `)
      .eq('deals.client_id', clientId)
      .eq('transcript_type', 'client_delivery') // Only client-facing calls
      .gte('meeting_date', weekStart.toISOString())
      .lte('meeting_date', weekEnd.toISOString())
      .order('meeting_date', { ascending: true })

    if (!transcripts || transcripts.length === 0) {
      return {
        clientId,
        clientName: client.name,
        weekStart: weekStart.toISOString(),
        weekEnd: weekEnd.toISOString(),
        summary: 'No client meetings this week.',
        keyPoints: [],
        actionItems: [],
        risks: [],
        progress: 'No activity',
        nextSteps: [],
        transcriptsAnalyzed: 0,
      }
    }

    // Generate digest using Claude
    const digest = await this.generateDigestFromTranscripts(
      client.name,
      transcripts,
      weekStart,
      weekEnd
    )

    return {
      clientId,
      clientName: client.name,
      weekStart: weekStart.toISOString(),
      weekEnd: weekEnd.toISOString(),
      ...digest,
      transcriptsAnalyzed: transcripts.length,
    }
  }

  /**
   * Generate digest from transcript data using Claude
   */
  private async generateDigestFromTranscripts(
    clientName: string,
    transcripts: any[],
    weekStart: Date,
    weekEnd: Date
  ): Promise<Omit<WeeklyDigest, 'clientId' | 'clientName' | 'weekStart' | 'weekEnd' | 'transcriptsAnalyzed'>> {
    const context = transcripts
      .map(
        (t, i) => `
[MEETING ${i + 1}] ${t.title}
Date: ${new Date(t.meeting_date).toLocaleDateString()}
Summary: ${t.summary || 'No summary'}
${t.full_text ? `\nKey Excerpts:\n${t.full_text.substring(0, 1500)}` : ''}
${t.action_items && t.action_items.length > 0 ? `\nAction Items:\n${JSON.stringify(t.action_items, null, 2)}` : ''}
`
      )
      .join('\n---\n')

    const prompt = `You are generating a weekly digest for ${clientName} covering ${weekStart.toLocaleDateString()} to ${weekEnd.toLocaleDateString()}.

Meeting Transcripts:
${context}

Generate a comprehensive weekly digest in JSON format:

{
  "summary": "2-3 sentence executive summary of the week",
  "keyPoints": ["bullet point 1", "bullet point 2", ...],
  "actionItems": [
    {
      "description": "what needs to be done",
      "owner": "who is responsible",
      "priority": "high" | "medium" | "low"
    }
  ],
  "risks": ["identified risk 1", "risk 2", ...],
  "progress": "What was accomplished this week",
  "nextSteps": ["what's planned for next week", ...]
}

Focus on:
- Technical progress and challenges
- Blockers or risks
- Action items and ownership
- What's working well
- What needs attention`

    const response = await this.anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2048,
      messages: [{ role: 'user', content: prompt }],
    })

    const responseText = response.content[0].type === 'text' ? response.content[0].text : ''

    // Parse JSON response
    const jsonMatch = responseText.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      throw new Error('Failed to parse digest response')
    }

    return JSON.parse(jsonMatch[0])
  }

  /**
   * Generate digests for all active clients
   */
  async generateAllDigests(weekOffset: number = 0): Promise<WeeklyDigest[]> {
    const supabase = createAdminClient()

    // Get all clients with active deals
    const { data: clients } = await supabase
      .from('clients')
      .select('id')
      .in('deals.status', ['build', 'discovery', 'testing', 'hypercare'])

    if (!clients) {
      return []
    }

    const digests: WeeklyDigest[] = []

    for (const client of clients) {
      try {
        const digest = await this.generateWeeklyDigest(client.id, weekOffset)
        if (digest.transcriptsAnalyzed > 0) {
          digests.push(digest)
        }
      } catch (error: any) {
        console.error(`Error generating digest for client ${client.id}:`, error.message)
      }
    }

    return digests
  }
}
