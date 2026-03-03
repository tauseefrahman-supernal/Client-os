/**
 * AI Context Agent
 *
 * Intelligent query system for transcripts and client data.
 * Answers questions like:
 * - "What modules are similar between Adam Hodson and Heritage?"
 * - "What did W23 say about lead quality in Week 6?"
 * - "Which clients use Retell AI?"
 */

import Anthropic from '@anthropic-ai/sdk'
import { createAdminClient } from '../supabase/admin'
import { vectorSearch } from './vector-search'

export interface QueryResult {
  answer: string
  sources: Array<{
    transcript_id: string
    title: string
    date: string
    excerpt: string
    client_name: string
  }>
  confidence: number // 0-100
}

export class ContextAgent {
  private anthropic: Anthropic
  private supabase: ReturnType<typeof createAdminClient>

  constructor(apiKey?: string) {
    this.anthropic = new Anthropic({
      apiKey: apiKey || process.env.ANTHROPIC_API_KEY,
    })
    this.supabase = createAdminClient()
  }

  /**
   * Query the knowledge base
   */
  async query(question: string, options?: {
    clientFilter?: string[]
    transcriptTypeFilter?: ('client_delivery' | 'sales' | 'internal' | 'internal_client')[]
    dateRange?: { start: Date; end: Date }
  }): Promise<QueryResult> {
    // Step 1: Retrieve relevant transcripts
    const relevantTranscripts = await this.retrieveRelevantTranscripts(question, options)

    if (relevantTranscripts.length === 0) {
      return {
        answer: "I couldn't find any relevant information in the transcripts to answer that question.",
        sources: [],
        confidence: 0,
      }
    }

    // Step 2: Use Claude to answer the question based on the transcripts
    const answer = await this.generateAnswer(question, relevantTranscripts)

    return answer
  }

  /**
   * Retrieve transcripts relevant to the query using vector search
   */
  private async retrieveRelevantTranscripts(
    question: string,
    options?: {
      clientFilter?: string[]
      transcriptTypeFilter?: ('client_delivery' | 'sales' | 'internal' | 'internal_client')[]
      dateRange?: { start: Date; end: Date }
    }
  ): Promise<any[]> {
    // Try vector search first (if embeddings exist)
    try {
      const vectorResults = await vectorSearch.searchTranscripts(question, {
        limit: 10,
        clientFilter: options?.clientFilter,
        transcriptTypeFilter: options?.transcriptTypeFilter,
        dateRange: options?.dateRange,
        similarityThreshold: 0.7,
      })

      if (vectorResults.length > 0) {
        // Fetch full transcript data for the vector search results
        const transcriptIds = vectorResults.map(r => r.transcript_id)

        const { data: transcripts, error } = await this.supabase
          .from('transcripts')
          .select(`
            id,
            title,
            meeting_date,
            summary,
            full_text,
            participants,
            transcript_type,
            deals!inner(
              clients!inner(name)
            )
          `)
          .in('id', transcriptIds)

        if (!error && transcripts && transcripts.length > 0) {
          // Sort by vector similarity order
          const sortedTranscripts = transcriptIds
            .map(id => transcripts.find(t => t.id === id))
            .filter(Boolean)

          return sortedTranscripts.slice(0, 5)
        }
      }
    } catch (vectorError) {
      console.warn('Vector search failed, falling back to keyword search:', vectorError)
    }

    // Fallback: Use keyword-based retrieval
    let query = this.supabase
      .from('transcripts')
      .select(`
        id,
        title,
        meeting_date,
        summary,
        full_text,
        participants,
        transcript_type,
        deals!inner(
          clients!inner(name)
        )
      `)
      .not('summary', 'is', null)

    // Apply filters
    if (options?.clientFilter && options.clientFilter.length > 0) {
      query = query.in('deals.clients.name', options.clientFilter)
    }

    if (options?.transcriptTypeFilter && options.transcriptTypeFilter.length > 0) {
      query = query.in('transcript_type', options.transcriptTypeFilter)
    }

    if (options?.dateRange) {
      query = query
        .gte('meeting_date', options.dateRange.start.toISOString())
        .lte('meeting_date', options.dateRange.end.toISOString())
    }

    // Order by relevance (most recent first)
    query = query.order('meeting_date', { ascending: false }).limit(20)

    const { data: transcripts, error } = await query

    if (error || !transcripts) {
      console.error('Error fetching transcripts:', error)
      return []
    }

    // Use Claude to rank transcripts by relevance
    const rankedTranscripts = await this.rankTranscriptsByRelevance(question, transcripts)

    // Return top 5 most relevant
    return rankedTranscripts.slice(0, 5)
  }

  /**
   * Rank transcripts by relevance to the query
   */
  private async rankTranscriptsByRelevance(question: string, transcripts: any[]): Promise<any[]> {
    const rankingPrompt = `Question: ${question}

Rank these transcripts by relevance to the question (1 = most relevant):

${transcripts.map((t, i) => `
${i + 1}. ${t.title} (${new Date(t.meeting_date).toLocaleDateString()})
   Client: ${t.deals?.clients?.name || 'Unknown'}
   Summary: ${t.summary?.substring(0, 200) || 'No summary'}
`).join('\n')}

Respond with ONLY a comma-separated list of transcript numbers in order of relevance.
Example: 3,1,5,2,4`

    const response = await this.anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 256,
      messages: [{ role: 'user', content: rankingPrompt }],
    })

    const responseText = response.content[0].type === 'text' ? response.content[0].text : ''
    const rankings = responseText.trim().split(',').map(n => parseInt(n.trim()) - 1)

    // Reorder transcripts based on rankings
    return rankings
      .filter(i => i >= 0 && i < transcripts.length)
      .map(i => transcripts[i])
  }

  /**
   * Generate answer using Claude based on relevant transcripts
   */
  private async generateAnswer(question: string, transcripts: any[]): Promise<QueryResult> {
    const context = transcripts.map((t, i) => `
[TRANSCRIPT ${i + 1}]
Title: ${t.title}
Client: ${t.deals?.clients?.name || 'Unknown'}
Date: ${new Date(t.meeting_date).toLocaleDateString()}
Summary: ${t.summary || 'No summary available'}
${t.full_text ? `\nFull Text (first 1000 chars):\n${t.full_text.substring(0, 1000)}` : ''}
`).join('\n---\n')

    const prompt = `You are Supernal's AI assistant with access to meeting transcripts.

Question: ${question}

Available Context:
${context}

Instructions:
1. Answer the question based ONLY on the information in the transcripts above
2. Cite specific transcripts when making claims (e.g., "In the Heritage call on 1/29...")
3. If the transcripts don't contain enough information, say so
4. Be specific and actionable
5. At the end, provide a confidence score (0-100) indicating how well the transcripts answered the question

Format your response as:
ANSWER: [Your detailed answer here]

CONFIDENCE: [0-100]`

    const response = await this.anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2048,
      messages: [{ role: 'user', content: prompt }],
    })

    const responseText = response.content[0].type === 'text' ? response.content[0].text : ''

    // Parse response
    const answerMatch = responseText.match(/ANSWER:\s*([\s\S]*?)\n\nCONFIDENCE:/i)
    const confidenceMatch = responseText.match(/CONFIDENCE:\s*(\d+)/i)

    const answer = answerMatch ? answerMatch[1].trim() : responseText
    const confidence = confidenceMatch ? parseInt(confidenceMatch[1]) : 50

    // Build sources
    const sources = transcripts.map(t => ({
      transcript_id: t.id,
      title: t.title,
      date: new Date(t.meeting_date).toLocaleDateString(),
      excerpt: t.summary?.substring(0, 200) || '',
      client_name: t.deals?.clients?.name || 'Unknown',
    }))

    return {
      answer,
      sources,
      confidence,
    }
  }

  /**
   * Cross-client comparison
   */
  async compareClients(clients: string[], aspect: string): Promise<QueryResult> {
    const question = `Compare ${aspect} across these clients: ${clients.join(', ')}`
    return this.query(question, {
      clientFilter: clients,
      transcriptTypeFilter: ['client_delivery', 'sales'],
    })
  }

  /**
   * Find clients using a specific technology
   */
  async findClientsByTechnology(technology: string): Promise<{
    clients: Array<{ name: string; mentions: number }>
    details: string
  }> {
    const question = `Which clients mentioned or use ${technology}?`
    const result = await this.query(question, {
      transcriptTypeFilter: ['client_delivery', 'sales'],
    })

    // Extract client mentions from sources
    const clientMentions = new Map<string, number>()
    result.sources.forEach(source => {
      const count = clientMentions.get(source.client_name) || 0
      clientMentions.set(source.client_name, count + 1)
    })

    const clients = Array.from(clientMentions.entries())
      .map(([name, mentions]) => ({ name, mentions }))
      .sort((a, b) => b.mentions - a.mentions)

    return {
      clients,
      details: result.answer,
    }
  }
}
