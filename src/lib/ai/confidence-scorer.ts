/**
 * Confidence Scoring Service
 *
 * Analyzes transcripts using Claude API to calculate scoping confidence scores
 * based on the 20-criteria rubric from Scoping Questions Appendix.
 */

import Anthropic from '@anthropic-ai/sdk'
import { createAdminClient } from '../supabase/admin'

export interface ScoringCriterion {
  id: string
  checkItem: string
  guidingQuestion: string
}

export interface CriterionScore {
  criterion: ScoringCriterion
  status: 'complete' | 'partial' | 'missing'
  evidence: string
  confidence: number // 0-1
}

export interface ConfidenceScore {
  dealId: string
  overallScore: number // 0-100
  criteriaScores: CriterionScore[]
  transcriptsAnalyzed: number
  readinessForBuild: 'low' | 'medium' | 'medium-high' | 'high'
  summary: string
  majorUnknowns: string[]
  calculatedAt: Date
}

// The 20 scoring criteria from Scoping Questions Appendix
export const SCORING_CRITERIA: ScoringCriterion[] = [
  {
    id: 'business_problem',
    checkItem: 'Business Problem Identified',
    guidingQuestion: "Did we clearly capture the client's core business problem and desired outcome (their KPI, not ours)?",
  },
  {
    id: 'problem_urgency',
    checkItem: 'Problem Cost & Urgency',
    guidingQuestion: 'Did we understand why this problem matters now (cost of doing nothing, urgency, priority)?',
  },
  {
    id: 'persona_mapped',
    checkItem: 'Persona Role Mapped',
    guidingQuestion: 'Did we map the need to a clear Supernal persona type (e.g., Coco, Sam, Dean, Eli, Randall, Custom)?',
  },
  {
    id: 'persona_vs_custom',
    checkItem: 'Persona vs Custom Build',
    guidingQuestion: 'Did we clarify whether this is a standard persona pattern or a highly custom build?',
  },
  {
    id: 'kpis_defined',
    checkItem: 'Supernal-controlled KPIs Defined',
    guidingQuestion: 'Did we identify the specific levers we control (e.g., completion rates, accuracy, latency, error reduction)?',
  },
  {
    id: 'baseline_metrics',
    checkItem: 'Baseline Metrics Captured',
    guidingQuestion: 'Did we capture any baseline data the client has (current throughput, error rates, time taken)?',
  },
  {
    id: 'primary_workflow',
    checkItem: 'Primary Workflow Understood',
    guidingQuestion: "Did we document the main workflow from start to finish in the client's words?",
  },
  {
    id: 'edge_cases',
    checkItem: 'Edge Cases & Failure Modes',
    guidingQuestion: 'Did we ask what happens when the happy path breaks (no response, system down, missing data, etc.)?',
  },
  {
    id: 'human_ai_boundaries',
    checkItem: 'Human vs AI Boundaries',
    guidingQuestion: 'Did we clarify which steps must stay human-controlled vs which can be automated?',
  },
  {
    id: 'platforms_listed',
    checkItem: 'Platforms Listed',
    guidingQuestion: 'Did we list all key platforms and tools involved in the workflow?',
  },
  {
    id: 'platform_access',
    checkItem: 'Platform Access & APIs',
    guidingQuestion: 'Did we ask about API access, credentials, limits, and any security constraints for each platform?',
  },
  {
    id: 'existing_automations',
    checkItem: 'Existing Automations',
    guidingQuestion: 'Did we ask what automation or RPA already exists that we must integrate with or avoid breaking?',
  },
  {
    id: 'operational_volume',
    checkItem: 'Operational Volume',
    guidingQuestion: 'Did we capture volumes (daily/monthly), peak loads, and concurrency expectations?',
  },
  {
    id: 'sla_latency',
    checkItem: 'SLA & Latency Expectations',
    guidingQuestion: 'Did we understand how fast responses must be (near real-time vs async, on-call vs later)?',
  },
  {
    id: 'compliance',
    checkItem: 'Regulatory / Compliance Constraints',
    guidingQuestion: 'Did we ask about compliance, data residency, audit, or regulatory constraints?',
  },
  {
    id: 'success_definition',
    checkItem: "Client's Definition of Success",
    guidingQuestion: 'Did we ask how the client will judge success after 90 days (in their own language)?',
  },
  {
    id: 'risks_unknowns',
    checkItem: 'Risks & Unknowns Captured',
    guidingQuestion: 'Did we explicitly list major unknowns, risks, or dependencies?',
  },
  {
    id: 'value_vs_features',
    checkItem: 'Value vs Features',
    guidingQuestion: 'Did we keep the conversation anchored in business value instead of only talking about AI features?',
  },
  {
    id: 'next_steps',
    checkItem: 'Next Steps Clear',
    guidingQuestion: 'Did we leave the call with clear next steps (documents needed, SOPs, credentials, follow-up meeting)?',
  },
  {
    id: 'technical_unknowns',
    checkItem: 'Technical Unknowns (Count)',
    guidingQuestion: 'How many technical unknowns did we identify that need engineering review?',
  },
]

export class ConfidenceScorer {
  private anthropic: Anthropic

  constructor(apiKey?: string) {
    this.anthropic = new Anthropic({
      apiKey: apiKey || process.env.ANTHROPIC_API_KEY,
    })
  }

  /**
   * Calculate confidence score for a deal by analyzing all its transcripts
   */
  async calculateScore(dealId: string): Promise<ConfidenceScore> {
    const supabase = createAdminClient()

    // Fetch deal info
    const { data: deal, error: dealError } = await supabase
      .from('deals')
      .select('id, client_id, status')
      .eq('id', dealId)
      .single()

    if (dealError || !deal) {
      throw new Error(`Could not find deal ${dealId}`)
    }

    // Fetch all transcripts for this deal's client
    const { data: transcripts, error: transcriptError } = await supabase
      .from('transcripts')
      .select('id, title, meeting_date, transcript_text, summary, action_items')
      .eq('client_id', deal.client_id)
      .order('meeting_date', { ascending: true })

    if (transcriptError) {
      throw new Error(`Error fetching transcripts: ${transcriptError.message}`)
    }

    if (!transcripts || transcripts.length === 0) {
      throw new Error(`No transcripts found for deal ${dealId}`)
    }

    console.log(`\n📊 Analyzing ${transcripts.length} transcripts for confidence scoring...`)

    // Analyze transcripts using Claude
    const criteriaScores = await this.analyzeTranscripts(transcripts)

    // Calculate overall score
    const overallScore = this.calculateOverallScore(criteriaScores)

    // Determine readiness
    const readinessForBuild = this.determineReadiness(overallScore, criteriaScores)

    // Extract major unknowns
    const majorUnknowns = this.extractMajorUnknowns(criteriaScores)

    // Generate summary
    const summary = this.generateSummary(overallScore, criteriaScores, readinessForBuild)

    return {
      dealId,
      overallScore,
      criteriaScores,
      transcriptsAnalyzed: transcripts.length,
      readinessForBuild,
      summary,
      majorUnknowns,
      calculatedAt: new Date(),
    }
  }

  /**
   * Analyze transcripts using Claude API
   */
  private async analyzeTranscripts(transcripts: any[]): Promise<CriterionScore[]> {
    // Combine all transcript text
    const combinedTranscripts = transcripts
      .map((t) => {
        return `=== ${t.title} (${t.meeting_date}) ===\n${t.transcript_text || t.summary || ''}`
      })
      .join('\n\n')

    // Build prompt for Claude
    const prompt = this.buildAnalysisPrompt(combinedTranscripts)

    // Call Claude API
    const response = await this.anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    })

    // Parse Claude's response
    const analysisText = response.content[0].type === 'text' ? response.content[0].text : ''
    return this.parseClaudeResponse(analysisText)
  }

  /**
   * Build the analysis prompt for Claude
   */
  private buildAnalysisPrompt(transcripts: string): string {
    const criteriaList = SCORING_CRITERIA.map(
      (c, i) => `${i + 1}. ${c.checkItem}: ${c.guidingQuestion}`
    ).join('\n')

    return `You are a scoping quality analyst for Supernal, a company that builds AI employees.

Your task is to analyze client meeting transcripts and evaluate how well the scoping process captured key information.

SCORING CRITERIA (20 items):
${criteriaList}

TRANSCRIPTS TO ANALYZE:
${transcripts.slice(0, 50000)} ${transcripts.length > 50000 ? '\n\n[Truncated for length...]' : ''}

INSTRUCTIONS:
For each of the 20 criteria above, assess:
1. Status: complete (fully answered), partial (partially answered), or missing (not addressed)
2. Evidence: Quote or summarize specific evidence from the transcripts
3. Confidence: A number from 0.0 to 1.0 indicating how confident you are in this assessment

Respond in this exact JSON format:
{
  "criteria": [
    {
      "id": "business_problem",
      "status": "complete" | "partial" | "missing",
      "evidence": "Direct quote or summary of evidence",
      "confidence": 0.0 to 1.0
    },
    ...
  ]
}

Be objective and evidence-based. If something wasn't discussed, mark it as missing rather than assuming.`
  }

  /**
   * Parse Claude's JSON response into CriterionScore objects
   */
  private parseClaudeResponse(analysisText: string): CriterionScore[] {
    try {
      // Extract JSON from response (handle markdown code blocks)
      const jsonMatch = analysisText.match(/```(?:json)?\n?([\s\S]*?)\n?```/) ||
        analysisText.match(/\{[\s\S]*\}/)

      if (!jsonMatch) {
        throw new Error('Could not find JSON in Claude response')
      }

      const jsonText = jsonMatch[1] || jsonMatch[0]
      const parsed = JSON.parse(jsonText)

      return parsed.criteria.map((c: any) => {
        const criterion = SCORING_CRITERIA.find((sc) => sc.id === c.id)
        if (!criterion) {
          throw new Error(`Unknown criterion ID: ${c.id}`)
        }

        return {
          criterion,
          status: c.status,
          evidence: c.evidence,
          confidence: c.confidence,
        }
      })
    } catch (error) {
      console.error('Error parsing Claude response:', error)
      console.error('Raw response:', analysisText)
      throw new Error(`Failed to parse Claude response: ${error}`)
    }
  }

  /**
   * Calculate overall score from criteria scores
   */
  private calculateOverallScore(criteriaScores: CriterionScore[]): number {
    const weights = {
      complete: 1.0,
      partial: 0.5,
      missing: 0.0,
    }

    const totalWeight = criteriaScores.reduce((sum, cs) => {
      return sum + weights[cs.status] * cs.confidence
    }, 0)

    const maxWeight = criteriaScores.length // All complete with 1.0 confidence

    return Math.round((totalWeight / maxWeight) * 100)
  }

  /**
   * Determine readiness for build based on score
   */
  private determineReadiness(
    score: number,
    criteriaScores: CriterionScore[]
  ): 'low' | 'medium' | 'medium-high' | 'high' {
    const criticalCriteria = [
      'business_problem',
      'primary_workflow',
      'platforms_listed',
      'kpis_defined',
    ]

    const criticalMissing = criteriaScores.filter(
      (cs) => criticalCriteria.includes(cs.criterion.id) && cs.status === 'missing'
    )

    if (score >= 75 && criticalMissing.length === 0) return 'high'
    if (score >= 60 && criticalMissing.length <= 1) return 'medium-high'
    if (score >= 40) return 'medium'
    return 'low'
  }

  /**
   * Extract major unknowns from missing/partial criteria
   */
  private extractMajorUnknowns(criteriaScores: CriterionScore[]): string[] {
    return criteriaScores
      .filter((cs) => cs.status === 'missing' || (cs.status === 'partial' && cs.confidence < 0.5))
      .map((cs) => cs.criterion.checkItem)
  }

  /**
   * Generate human-readable summary
   */
  private generateSummary(
    score: number,
    criteriaScores: CriterionScore[],
    readiness: string
  ): string {
    const complete = criteriaScores.filter((cs) => cs.status === 'complete').length
    const partial = criteriaScores.filter((cs) => cs.status === 'partial').length
    const missing = criteriaScores.filter((cs) => cs.status === 'missing').length

    let summary = `Scoping confidence: ${score}% (${complete} complete, ${partial} partial, ${missing} missing). `

    if (readiness === 'high') {
      summary += 'High readiness for build — excellent discovery coverage.'
    } else if (readiness === 'medium-high') {
      summary += 'Medium-high readiness — good coverage with minor gaps to address.'
    } else if (readiness === 'medium') {
      summary += 'Medium readiness — needs additional discovery in key areas.'
    } else {
      summary += 'Low readiness — significant gaps in scoping, not ready for build.'
    }

    return summary
  }

  /**
   * Save confidence score to database
   */
  async saveScore(score: ConfidenceScore): Promise<void> {
    const supabase = createAdminClient()

    // Update deal's confidence_score
    const { error: dealError } = await supabase
      .from('deals')
      .update({
        confidence_score: score.overallScore,
      })
      .eq('id', score.dealId)

    if (dealError) {
      throw new Error(`Error updating deal confidence_score: ${dealError.message}`)
    }

    // Store detailed scoring breakdown in JSON column (if we add one)
    // For now, just log it
    console.log(`\n✅ Saved confidence score: ${score.overallScore}% for deal ${score.dealId}`)
  }
}
