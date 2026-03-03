/**
 * Fathom API Client
 * Wrapper for Fathom's REST API
 */

import type {
  FathomRecording,
  FathomTranscript,
  FathomSummary,
  FathomListRecordingsParams,
  FathomAPIResponse,
} from './types'

export class FathomClient {
  private apiKey: string
  private baseUrl: string

  constructor(apiKey?: string, baseUrl?: string) {
    this.apiKey = apiKey || process.env.FATHOM_API_KEY || ''
    this.baseUrl = baseUrl || process.env.FATHOM_API_URL || 'https://api.fathom.ai/external/v1'

    if (!this.apiKey) {
      throw new Error('Fathom API key is required')
    }
  }

  private async fetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`

    const response = await fetch(url, {
      ...options,
      headers: {
        'X-Api-Key': this.apiKey,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    })

    if (!response.ok) {
      const error = await response.text()
      throw new Error(`Fathom API error (${response.status}): ${error}`)
    }

    return response.json()
  }

  /**
   * List all recordings (meetings)
   */
  async listRecordings(params: FathomListRecordingsParams = {}): Promise<FathomRecording[]> {
    const queryParams = new URLSearchParams()

    if (params.limit) queryParams.set('limit', String(params.limit))
    if (params.offset) queryParams.set('offset', String(params.offset))
    if (params.since) queryParams.set('since', params.since)
    if (params.until) queryParams.set('until', params.until)

    const query = queryParams.toString()
    const endpoint = `/meetings${query ? `?${query}` : ''}`

    const response = await this.fetch<{ items: FathomRecording[]; next_cursor?: string; limit: number }>(endpoint)
    return response.items || []
  }

  /**
   * Get a single recording by ID
   */
  async getRecording(recordingId: string): Promise<FathomRecording> {
    const response = await this.fetch<FathomAPIResponse<FathomRecording>>(
      `/recordings/${recordingId}`
    )
    return response.data
  }

  /**
   * Get transcript for a recording
   */
  async getTranscript(recordingId: string): Promise<FathomTranscript> {
    const response = await this.fetch<FathomAPIResponse<FathomTranscript>>(
      `/recordings/${recordingId}/transcript`
    )
    return response.data
  }

  /**
   * Get summary for a recording
   */
  async getSummary(recordingId: string): Promise<FathomSummary> {
    const response = await this.fetch<FathomAPIResponse<FathomSummary>>(
      `/recordings/${recordingId}/summary`
    )
    return response.data
  }

  /**
   * Test API connection
   */
  async testConnection(): Promise<boolean> {
    try {
      await this.listRecordings({ limit: 1 })
      return true
    } catch (error) {
      console.error('Fathom API connection test failed:', error)
      return false
    }
  }
}

/**
 * Create a Fathom client instance
 */
export function createFathomClient(apiKey?: string, baseUrl?: string): FathomClient {
  return new FathomClient(apiKey, baseUrl)
}
