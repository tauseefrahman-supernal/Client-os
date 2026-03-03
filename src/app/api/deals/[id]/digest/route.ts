import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import Anthropic from '@anthropic-ai/sdk'
import { startOfWeek, endOfWeek, format, isWithinInterval, parseISO } from 'date-fns'

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const dealId = params.id
    const { weekStart } = await request.json()

    const supabase = await createClient()

    // Get deal info
    const { data: deal } = await (supabase as any)
      .from('deals')
      .select(`
        *,
        clients (
          name
        )
      `)
      .eq('id', dealId)
      .single()

    if (!deal) {
      return NextResponse.json({ error: 'Deal not found' }, { status: 404 })
    }

    // Calculate week range
    const weekDate = weekStart ? parseISO(weekStart) : new Date()
    const weekStartDate = startOfWeek(weekDate, { weekStartsOn: 1 })
    const weekEndDate = endOfWeek(weekDate, { weekStartsOn: 1 })

    // Get transcripts for this week
    const { data: transcripts } = await (supabase as any)
      .from('transcripts')
      .select('*')
      .eq('deal_id', dealId)

    const weeklyTranscripts = (transcripts || []).filter((t: any) => {
      const meetingDate = parseISO(t.meeting_date)
      return isWithinInterval(meetingDate, { start: weekStartDate, end: weekEndDate })
    })

    // Get hours for this week
    const { data: hoursEntries } = await (supabase as any)
      .from('hours_entries')
      .select('*')
      .eq('deal_id', dealId)

    const weeklyHours = (hoursEntries || []).filter((h: any) => {
      const entryDate = parseISO(h.date)
      return isWithinInterval(entryDate, { start: weekStartDate, end: weekEndDate })
    })

    const totalWeeklyHours = weeklyHours.reduce((sum: number, h: any) => sum + h.hours, 0)

    // Get change requests from this week
    const { data: changeRequests } = await (supabase as any)
      .from('change_requests')
      .select('*')
      .eq('deal_id', dealId)

    const weeklyChanges = (changeRequests || []).filter((c: any) => {
      const createdDate = parseISO(c.created_at)
      return isWithinInterval(createdDate, { start: weekStartDate, end: weekEndDate })
    })

    // Prepare context for Claude
    const context = {
      client: deal.clients.name,
      weekRange: `${format(weekStartDate, 'MMM d')} - ${format(weekEndDate, 'MMM d, yyyy')}`,
      meetings: weeklyTranscripts.map((t: any) => ({
        title: t.title,
        date: format(parseISO(t.meeting_date), 'MMM d'),
        summary: t.summary,
        actionItems: t.action_items,
      })),
      hoursUsed: Math.round(totalWeeklyHours * 10) / 10,
      changes: weeklyChanges.map((c: any) => ({
        description: c.description,
        status: c.status,
        hoursImpact: c.hours_impact,
      })),
    }

    // Generate digest using Claude
    const anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    })

    const prompt = `You are a project manager creating a weekly digest for ${context.client}.

Week: ${context.weekRange}

Meetings this week:
${context.meetings.length > 0 ? context.meetings.map((m: any) => `
- ${m.title} (${m.date})
  Summary: ${m.summary || 'No summary'}
  Action Items: ${m.actionItems?.join(', ') || 'None'}
`).join('\n') : 'No meetings this week'}

Hours logged: ${context.hoursUsed} hours

Scope changes:
${context.changes.length > 0 ? context.changes.map((c: any) => `
- ${c.description} (${c.status}) - ${c.hoursImpact} hours impact
`).join('\n') : 'No scope changes'}

Please generate a concise weekly digest that includes:
1. Summary of key developments this week
2. Meetings held and outcomes
3. Hours utilization
4. Any blockers or risks identified
5. Priorities for next week

Keep it professional, concise, and actionable. Format with markdown headings.`

    const message = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    })

    const digestContent = message.content[0].type === 'text' ? message.content[0].text : ''

    // Store digest in database
    const { data: digest, error } = await (supabase as any)
      .from('weekly_digests')
      .insert({
        deal_id: dealId,
        week_start: weekStartDate.toISOString(),
        week_end: weekEndDate.toISOString(),
        digest_content: digestContent,
        meetings_count: weeklyTranscripts.length,
        hours_logged: totalWeeklyHours,
      })
      .select()
      .single()

    if (error) {
      console.error('Error storing digest:', error)
      return NextResponse.json({ error: 'Failed to store digest' }, { status: 500 })
    }

    return NextResponse.json({ digest })
  } catch (error: any) {
    console.error('Error generating digest:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to generate digest' },
      { status: 500 }
    )
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const dealId = params.id
    const supabase = await createClient()

    // Get all digests for this deal
    const { data: digests, error } = await (supabase as any)
      .from('weekly_digests')
      .select('*')
      .eq('deal_id', dealId)
      .order('week_start', { ascending: false })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ digests })
  } catch (error: any) {
    console.error('Error fetching digests:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
