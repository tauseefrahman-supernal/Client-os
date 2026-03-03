/**
 * Scope Creep Detector
 *
 * Analyzes transcripts to detect scope creep by comparing
 * current discussions against original scope
 */

import Anthropic from '@anthropic-ai/sdk'
import { createAdminClient } from '../supabase/admin'

export interface ScopeCreepAlert {
  severity: 'high' | 'medium' | 'low'
  category: 'new_feature' | 'expanded_requirement' | 'additional_integration' | 'timeline_extension' | 'resource_increase'
  description: string
  evidence: string
  transcript: {
    id: string
    title: string
    date: string
  }
  recommendation: string
}

export interface ScopeCreepReport {
  dealId: string
  clientName: string
  originalScope?: {
    total_hours: number
    modules: string[]
  }
  currentHoursSpent: number
  alerts: ScopeCreepAlert[]
  overallRisk: 'high' | 'medium' | 'low'
  summary: string
}

export class ScopeCreepDetector {
  private anthropic: Anthropic

  constructor(apiKey?: string) {
    this.anthropic = new Anthropic({
      apiKey: apiKey || process.env.ANTHROPIC_API_KEY,
    })
  }

  /**
   * Detect scope creep for a deal
   */
  async detectScopeCreep(dealId: string): Promise<ScopeCreepReport> {
    const supabase = createAdminClient()

    // Get deal with client info
    const { data: deal } = await supabase
      .from('deals')
      .select(`
        id,
        clients!inner(name),
        scope_versions(total_hours, change_notes)
      `)
      .eq('id', dealId)
      .single()

    if (!deal) {
      throw new Error('Deal not found')
    }

    const clientName = (deal as any).clients?.name

    // Get original scope
    const originalScope = (deal as any).scope_versions?.[0]

    // Get hours spent
    const { data: hoursEntries } = await supabase
      .from('hours_entries')
      .select('hours')
      .eq('deal_id', dealId)

    const currentHoursSpent = hoursEntries?.reduce((sum, entry) => sum + entry.hours, 0) || 0

    // Get recent transcripts (last 30 days)
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

    const { data: transcripts } = await supabase
      .from('transcripts')
      .select('id, title, meeting_date, summary, full_text')
      .eq('deal_id', dealId)
      .eq('transcript_type', 'client_delivery')
      .gte('meeting_date', thirtyDaysAgo.toISOString())
      .order('meeting_date', { ascending: false })

    if (!transcripts || transcripts.length === 0) {
      return {
        dealId,
        clientName,
        originalScope: originalScope ? {
          total_hours: originalScope.total_hours,
          modules: [],
        } : undefined,
        currentHoursSpent,
        alerts: [],
        overallRisk: 'low',
        summary: 'No recent client meetings to analyze.',
      }
    }

    // Analyze transcripts for scope creep
    const alerts = await this.analyzeTranscriptsForScopeCreep(
      clientName,
      originalScope?.change_notes || 'No original scope documented',
      transcripts
    )

    // Calculate overall risk
    const highAlerts = alerts.filter(a => a.severity === 'high').length
    const mediumAlerts = alerts.filter(a => a.severity === 'medium').length

    const overallRisk: 'high' | 'medium' | 'low' =
      highAlerts >= 2 ? 'high' :
      highAlerts >= 1 || mediumAlerts >= 3 ? 'medium' :
      'low'

    // Generate summary
    const summary = this.generateScopeSummary(alerts, currentHoursSpent, originalScope?.total_hours)

    return {
      dealId,
      clientName,
      originalScope: originalScope ? {
        total_hours: originalScope.total_hours,
        modules: [],
      } : undefined,
      currentHoursSpent,
      alerts,
      overallRisk,
      summary,
    }
  }

  /**
   * Analyze transcripts for scope creep indicators
   */
  private async analyzeTranscriptsForScopeCreep(
    clientName: string,
    originalScope: string,
    transcripts: any[]
  ): Promise<ScopeCreepAlert[]> {
    const context = transcripts
      .map(
        (t, i) => `
[MEETING ${i + 1}]
ID: ${t.id}
Title: ${t.title}
Date: ${new Date(t.meeting_date).toLocaleDateString()}
Summary: ${t.summary || 'No summary'}
${t.full_text ? `Content (first 1500 chars): ${t.full_text.substring(0, 1500)}` : ''}
`
      )
      .join('\n---\n')

    const prompt = `You are analyzing meeting transcripts for ${clientName} to detect scope creep.

ORIGINAL SCOPE:
${originalScope}

RECENT MEETINGS:
${context}

Identify any scope creep indicators. Look for:
1. New features or requirements not in original scope
2. Expanded requirements beyond original intent
3. Additional integrations or platforms
4. Timeline extensions or delays
5. Resource increases

Respond with JSON array of alerts:
[
  {
    "severity": "high" | "medium" | "low",
    "category": "new_feature" | "expanded_requirement" | "additional_integration" | "timeline_extension" | "resource_increase",
    "description": "brief description",
    "evidence": "quote from transcript",
    "transcriptIndex": 0,
    "recommendation": "what to do about it"
  }
]

Only include actual scope creep, not normal progress updates. Return empty array [] if no scope creep detected.`

    const response = await this.anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2048,
      messages: [{ role: 'user', content: prompt }],
    })

    const responseText = response.content[0].type === 'text' ? response.content[0].text : ''

    // Parse JSON response
    const jsonMatch = responseText.match(/\[[\s\S]*\]/)
    if (!jsonMatch) {
      return []
    }

    const alerts = JSON.parse(jsonMatch[0])

    // Map transcript indices back to actual transcript data
    return alerts.map((alert: any) => ({
      severity: alert.severity,
      category: alert.category,
      description: alert.description,
      evidence: alert.evidence,
      transcript: {
        id: transcripts[alert.transcriptIndex]?.id || '',
        title: transcripts[alert.transcriptIndex]?.title || '',
        date: transcripts[alert.transcriptIndex]?.meeting_date || '',
      },
      recommendation: alert.recommendation,
    }))
  }

  /**
   * Generate summary of scope status
   */
  private generateScopeSummary(
    alerts: ScopeCreepAlert[],
    hoursSpent: number,
    originalHours?: number
  ): string {
    if (alerts.length === 0) {
      return `Project appears on track with no detected scope creep. ${hoursSpent} hours logged${originalHours ? ` against ${originalHours} budgeted hours` : ''}.`
    }

    const highCount = alerts.filter(a => a.severity === 'high').length
    const mediumCount = alerts.filter(a => a.severity === 'medium').length
    const lowCount = alerts.filter(a => a.severity === 'low').length

    const hoursSummary = originalHours
      ? ` ${hoursSpent} of ${originalHours} hours used (${Math.round((hoursSpent / originalHours) * 100)}%).`
      : ` ${hoursSpent} hours logged.`

    if (highCount > 0) {
      return `⚠️ ${highCount} high-severity scope creep indicator${highCount > 1 ? 's' : ''} detected.${hoursSummary} Immediate attention recommended.`
    }

    if (mediumCount > 0) {
      return `⚠️ ${mediumCount} medium-severity scope indicator${mediumCount > 1 ? 's' : ''} detected.${hoursSummary} Review and alignment suggested.`
    }

    return `${lowCount} minor scope indicator${lowCount > 1 ? 's' : ''} noted.${hoursSummary} Monitor but no immediate action needed.`
  }
}
