/**
 * Transcript Classifier
 *
 * Uses Claude AI to automatically classify transcripts by type:
 * - client_delivery: Weekly client calls, implementation discussions
 * - sales: Pre-sale calls, discovery, scoping with prospects
 * - internal: Internal team meetings
 * - internal_client: Internal discussions about a specific client
 */

import Anthropic from '@anthropic-ai/sdk'
import { createAdminClient } from '../supabase/admin'

export interface ClassificationResult {
  transcript_id: string
  transcript_type: 'client_delivery' | 'sales' | 'internal' | 'internal_client'
  is_client_facing: boolean
  classification_confidence: number // 0-100
  reasoning: string
}

export class TranscriptClassifier {
  private anthropic: Anthropic

  constructor(apiKey?: string) {
    this.anthropic = new Anthropic({
      apiKey: apiKey || process.env.ANTHROPIC_API_KEY,
    })
  }

  /**
   * Classify a single transcript
   */
  async classifyTranscript(transcript: {
    id: string
    title: string
    participants: string[]
    summary?: string
    deal_id?: string
  }): Promise<ClassificationResult> {
    const prompt = this.buildClassificationPrompt(transcript)

    const response = await this.anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    })

    const responseText = response.content[0].type === 'text' ? response.content[0].text : ''
    return this.parseClassificationResponse(responseText, transcript.id)
  }

  /**
   * Classify all transcripts in batches
   */
  async classifyAllTranscripts(batchSize: number = 10): Promise<{
    total: number
    classified: number
    errors: number
  }> {
    const supabase = createAdminClient()

    // Get all unclassified transcripts
    const { data: transcripts, error } = await supabase
      .from('transcripts')
      .select('id, title, participants, summary, deal_id')
      .is('transcript_type', null)

    if (error || !transcripts) {
      throw new Error(`Failed to fetch transcripts: ${error?.message}`)
    }

    console.log(`\n🤖 Classifying ${transcripts.length} transcripts...`)

    let classified = 0
    let errors = 0

    // Process in batches
    for (let i = 0; i < transcripts.length; i += batchSize) {
      const batch = transcripts.slice(i, i + batchSize)

      await Promise.all(
        batch.map(async (transcript) => {
          try {
            const result = await this.classifyTranscript(transcript)

            // Update transcript with classification
            await supabase
              .from('transcripts')
              .update({
                transcript_type: result.transcript_type,
                is_client_facing: result.is_client_facing,
                classification_confidence: result.classification_confidence,
                auto_classified: true,
              })
              .eq('id', transcript.id)

            classified++
            if (classified % 10 === 0) {
              console.log(`   ✅ Classified ${classified}/${transcripts.length}...`)
            }
          } catch (error: any) {
            errors++
            console.error(`   ❌ Error classifying ${transcript.title}: ${error.message}`)
          }
        })
      )
    }

    return {
      total: transcripts.length,
      classified,
      errors,
    }
  }

  /**
   * Build classification prompt
   */
  private buildClassificationPrompt(transcript: {
    title: string
    participants: string[]
    summary?: string
    deal_id?: string
  }): string {
    return `You are a meeting classifier for Supernal, a company that builds AI employees.

Classify this meeting transcript into one of these categories:

1. **client_delivery**: Weekly client calls, implementation discussions, progress updates with active clients
2. **sales**: Pre-sale calls, discovery, scoping calls with prospects (not yet clients)
3. **internal**: Internal Supernal team meetings (standups, planning, internal training)
4. **internal_client**: Internal Supernal discussions ABOUT a specific client (but client not present)

Meeting Details:
Title: ${transcript.title}
Participants: ${transcript.participants.join(', ')}
${transcript.summary ? `Summary: ${transcript.summary.substring(0, 500)}` : ''}
Linked to deal: ${transcript.deal_id ? 'Yes' : 'No'}

Classification Rules:
- If external clients/prospects are present (non-getsupernal.ai emails), it's client_delivery or sales
- "Weekly" or "Implementation" in title with external participants = client_delivery
- "Sync" with only @getsupernal.ai emails = internal
- Client name in title but only internal participants = internal_client
- "Discovery" or "Scoping" with prospects = sales

Respond in this EXACT JSON format:
{
  "transcript_type": "client_delivery" | "sales" | "internal" | "internal_client",
  "is_client_facing": true | false,
  "classification_confidence": 0-100,
  "reasoning": "Brief explanation"
}`
  }

  /**
   * Parse Claude's classification response
   */
  private parseClassificationResponse(responseText: string, transcriptId: string): ClassificationResult {
    try {
      // Extract JSON from response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/)
      if (!jsonMatch) {
        throw new Error('No JSON found in response')
      }

      const parsed = JSON.parse(jsonMatch[0])

      return {
        transcript_id: transcriptId,
        transcript_type: parsed.transcript_type,
        is_client_facing: parsed.is_client_facing,
        classification_confidence: parsed.classification_confidence,
        reasoning: parsed.reasoning,
      }
    } catch (error) {
      console.error('Failed to parse response:', responseText)
      throw error
    }
  }
}
