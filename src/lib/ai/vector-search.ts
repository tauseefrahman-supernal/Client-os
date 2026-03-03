/**
 * Vector Search Service
 *
 * Uses OpenAI embeddings and pgvector for semantic transcript search
 */

import OpenAI from 'openai'
import { createAdminClient } from '@/lib/supabase/admin'

// Lazy-load OpenAI client to ensure env vars are loaded
let _openai: OpenAI | null = null
function getOpenAIClient(): OpenAI {
  if (!_openai) {
    _openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    })
  }
  return _openai
}

export interface SearchResult {
  transcript_id: string
  client_id: string
  client_name: string
  title: string
  date: string
  similarity: number
  snippet: string
  transcript_type?: string
}

export class VectorSearch {
  /**
   * Generate embedding for a text using OpenAI
   */
  async generateEmbedding(text: string): Promise<number[]> {
    const response = await getOpenAIClient().embeddings.create({
      model: 'text-embedding-3-small',
      input: text,
      encoding_format: 'float',
    })

    return response.data[0].embedding
  }

  /**
   * Generate and store embedding for a transcript
   */
  async embedTranscript(transcriptId: string): Promise<void> {
    const supabase = createAdminClient()

    // Get transcript content
    const { data: transcript, error: fetchError } = await supabase
      .from('transcripts')
      .select('id, title, summary, full_text')
      .eq('id', transcriptId)
      .single()

    if (fetchError || !transcript) {
      throw new Error(`Failed to fetch transcript: ${fetchError?.message}`)
    }

    // Build searchable text
    const searchableText = [
      transcript.title,
      transcript.summary || '',
      transcript.full_text?.substring(0, 8000) || '', // Limit to first 8000 chars
    ]
      .filter(Boolean)
      .join('\n\n')

    if (!searchableText.trim()) {
      console.warn(`Transcript ${transcriptId} has no content to embed`)
      return
    }

    // Generate embedding
    const embedding = await this.generateEmbedding(searchableText)

    // Store embedding
    const { error: updateError } = await supabase
      .from('transcripts')
      .update({
        embedding: JSON.stringify(embedding),
      })
      .eq('id', transcriptId)

    if (updateError) {
      throw new Error(`Failed to store embedding: ${updateError.message}`)
    }
  }

  /**
   * Search transcripts using vector similarity
   */
  async searchTranscripts(
    query: string,
    options?: {
      limit?: number
      clientFilter?: string[]
      transcriptTypeFilter?: ('client_delivery' | 'sales' | 'internal' | 'internal_client')[]
      dateRange?: { start: Date; end: Date }
      similarityThreshold?: number
    }
  ): Promise<SearchResult[]> {
    const supabase = createAdminClient()
    const limit = options?.limit || 10
    const threshold = options?.similarityThreshold || 0.7

    // Generate query embedding
    const queryEmbedding = await this.generateEmbedding(query)

    // Build the similarity search query
    // Note: This uses pgvector's cosine similarity function
    let rpcQuery = supabase.rpc('search_transcripts', {
      query_embedding: JSON.stringify(queryEmbedding),
      match_threshold: threshold,
      match_count: limit,
    })

    // Apply filters if provided
    if (options?.clientFilter && options.clientFilter.length > 0) {
      // Client filter will be handled in the RPC function
    }

    const { data, error } = await rpcQuery

    if (error) {
      throw new Error(`Vector search failed: ${error.message}`)
    }

    return (data || []).map((row: any) => ({
      transcript_id: row.id,
      client_id: row.client_id,
      client_name: row.client_name,
      title: row.title,
      date: row.date,
      similarity: row.similarity,
      snippet: row.snippet,
      transcript_type: row.transcript_type,
    }))
  }

  /**
   * Batch generate embeddings for all transcripts without embeddings
   */
  async batchEmbedTranscripts(batchSize: number = 20): Promise<{
    processed: number
    errors: number
  }> {
    const supabase = createAdminClient()
    let processed = 0
    let errors = 0

    // Get transcripts without embeddings
    const { data: transcripts, error } = await supabase
      .from('transcripts')
      .select('id, title')
      .is('embedding', null)
      .not('full_text', 'is', null) // Only process transcripts with content
      .limit(batchSize)

    if (error) {
      throw new Error(`Failed to fetch transcripts: ${error.message}`)
    }

    if (!transcripts || transcripts.length === 0) {
      console.log('✅ All transcripts have embeddings!')
      return { processed: 0, errors: 0 }
    }

    console.log(`\n📊 Processing ${transcripts.length} transcripts...`)

    for (const transcript of transcripts) {
      try {
        await this.embedTranscript(transcript.id)
        processed++
        console.log(`   ✅ ${processed}/${transcripts.length}: ${transcript.title.substring(0, 50)}...`)

        // Rate limiting - OpenAI allows ~3000 requests/min
        await new Promise((resolve) => setTimeout(resolve, 100))
      } catch (error: any) {
        errors++
        console.error(`   ❌ Error: ${transcript.title.substring(0, 50)}... - ${error.message}`)
      }
    }

    return { processed, errors }
  }

  /**
   * Find similar transcripts to a given transcript
   */
  async findSimilarTranscripts(
    transcriptId: string,
    limit: number = 5
  ): Promise<SearchResult[]> {
    const supabase = createAdminClient()

    // Get the source transcript's embedding
    const { data: transcript, error: fetchError } = await supabase
      .from('transcripts')
      .select('embedding, title')
      .eq('id', transcriptId)
      .single()

    if (fetchError || !transcript || !transcript.embedding) {
      throw new Error('Transcript not found or has no embedding')
    }

    // Use the embedding to find similar transcripts
    const { data, error } = await supabase.rpc('search_transcripts', {
      query_embedding: transcript.embedding,
      match_threshold: 0.7,
      match_count: limit + 1, // +1 to exclude self
    })

    if (error) {
      throw new Error(`Failed to find similar transcripts: ${error.message}`)
    }

    // Filter out the source transcript itself
    return (data || [])
      .filter((row: any) => row.id !== transcriptId)
      .slice(0, limit)
      .map((row: any) => ({
        transcript_id: row.id,
        client_id: row.client_id,
        client_name: row.client_name,
        title: row.title,
        date: row.date,
        similarity: row.similarity,
        snippet: row.snippet,
        transcript_type: row.transcript_type,
      }))
  }
}

export const vectorSearch = new VectorSearch()
