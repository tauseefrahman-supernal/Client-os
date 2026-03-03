/**
 * Weekly Digest API
 *
 * GET /api/clients/[id]/digest?week=0
 */

import { NextRequest, NextResponse } from 'next/server'
import { DigestGenerator } from '@/lib/ai/digest-generator'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const clientId = params.id
    const { searchParams } = new URL(request.url)
    const weekOffset = parseInt(searchParams.get('week') || '0')

    const generator = new DigestGenerator()
    const digest = await generator.generateWeeklyDigest(clientId, weekOffset)

    return NextResponse.json({
      success: true,
      data: digest,
    })
  } catch (error: any) {
    console.error('Digest generation error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 }
    )
  }
}
