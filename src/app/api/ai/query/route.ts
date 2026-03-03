/**
 * AI Context Agent Query API
 *
 * POST /api/ai/query
 * Body: { question: string, clientId?: string, transcriptTypes?: string[] }
 */

import { NextRequest, NextResponse } from 'next/server'
import { ContextAgent } from '@/lib/ai/context-agent'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { question, clientId, transcriptTypes, dateRange } = body

    if (!question) {
      return NextResponse.json(
        { error: 'Question is required' },
        { status: 400 }
      )
    }

    const agent = new ContextAgent()

    // Build filters
    const filters: any = {}

    if (clientId) {
      // Get client name from ID
      const { createAdminClient } = await import('@/lib/supabase/admin')
      const supabase = createAdminClient()
      const { data: client } = await supabase
        .from('clients')
        .select('name')
        .eq('id', clientId)
        .single()

      if (client) {
        filters.clientFilter = [client.name]
      }
    }

    if (transcriptTypes && transcriptTypes.length > 0) {
      filters.transcriptTypeFilter = transcriptTypes
    }

    if (dateRange) {
      filters.dateRange = {
        start: new Date(dateRange.start),
        end: new Date(dateRange.end),
      }
    }

    // Query the agent
    const result = await agent.query(question, filters)

    return NextResponse.json({
      success: true,
      data: result,
    })
  } catch (error: any) {
    console.error('AI query error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 }
    )
  }
}

export async function GET() {
  return NextResponse.json({
    message: 'AI Context Agent API',
    usage: 'POST with { question, clientId?, transcriptTypes?, dateRange? }',
  })
}
