/**
 * Confidence Score API Endpoint
 *
 * POST /api/deals/[id]/confidence - Recalculate confidence score for a deal
 */

import { NextRequest, NextResponse } from 'next/server'
import { ConfidenceScorer } from '@/lib/ai/confidence-scorer'

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const dealId = params.id

    const scorer = new ConfidenceScorer()
    const score = await scorer.calculateScore(dealId)
    await scorer.saveScore(score)

    return NextResponse.json({
      success: true,
      data: score,
    })
  } catch (error: any) {
    console.error('Error calculating confidence score:', error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 }
    )
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  return NextResponse.json({
    message: 'Use POST to recalculate confidence score',
    dealId: params.id,
  })
}
