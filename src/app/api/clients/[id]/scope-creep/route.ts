/**
 * Scope Creep Detection API
 *
 * GET /api/clients/[id]/scope-creep
 */

import { NextRequest, NextResponse } from 'next/server'
import { ScopeCreepDetector } from '@/lib/ai/scope-creep-detector'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const clientId = params.id

    // Get the deal for this client
    const supabase = createAdminClient()
    const { data: deal } = await supabase
      .from('deals')
      .select('id')
      .eq('client_id', clientId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    if (!deal) {
      return NextResponse.json(
        { success: false, error: 'No deal found for client' },
        { status: 404 }
      )
    }

    const detector = new ScopeCreepDetector()
    const report = await detector.detectScopeCreep(deal.id)

    return NextResponse.json({
      success: true,
      data: report,
    })
  } catch (error: any) {
    console.error('Scope creep detection error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 }
    )
  }
}
