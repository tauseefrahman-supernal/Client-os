import { createClient } from '@/lib/supabase/server'
import { StatCard } from '@/components/dashboard/stat-card'
import { NeedsAttentionList } from '@/components/dashboard/needs-attention-list'
import { ActivityFeed } from '@/components/dashboard/activity-feed'
import { DollarSign, Briefcase, Rocket, TrendingUp } from 'lucide-react'

async function getDashboardStats() {
  const supabase = await createClient()

  // Get all deals summary
  const { data: deals } = await (supabase as any)
    .from('v_deal_summary')
    .select('*')

  if (!deals) return null

  // Calculate stats
  const totalValue = deals.reduce((sum: number, deal: any) => sum + (deal.estimated_value || 0), 0)
  const inScoping = deals.filter((d: any) => d.status === 'in_scoping').length
  const inDelivery = deals.filter((d: any) => d.status === 'in_delivery').length
  const avgConfidence = deals.length > 0
    ? Math.round(deals.reduce((sum: number, d: any) => sum + (d.confidence_score || 0), 0) / deals.length)
    : 0

  return {
    totalValue,
    inScoping,
    inDelivery,
    avgConfidence,
  }
}

async function getNeedsAttention() {
  const supabase = await createClient()

  // Get delivery health data
  const { data: healthData } = await (supabase as any)
    .from('v_delivery_health')
    .select('*')

  if (!healthData) return []

  const needsAttention: any[] = []

  // Check for at-risk projects
  const atRisk = healthData.filter((d: any) => d.health_status === 'at_risk')
  atRisk.forEach((deal: any) => {
    needsAttention.push({
      id: deal.deal_id,
      client_name: deal.client_name,
      employee_name: deal.employee_name,
      reason: 'at_risk',
      details: `Hours at ${deal.hours_percent}% - ${deal.hours_used}/${deal.scoped_hours} hrs used`,
      urgency: 'high',
    })
  })

  // Check for low confidence
  const lowConfidence = healthData.filter((d: any) => d.confidence_score < 50)
  lowConfidence.forEach((deal: any) => {
    if (!needsAttention.find(item => item.id === deal.deal_id)) {
      needsAttention.push({
        id: deal.deal_id,
        client_name: deal.client_name,
        employee_name: deal.employee_name,
        reason: 'low_confidence',
        details: `Confidence score: ${deal.confidence_score}%`,
        urgency: 'medium',
      })
    }
  })

  // Check for no recent meetings
  const noMeeting = healthData.filter((d: any) => d.days_since_meeting > 14)
  noMeeting.forEach((deal: any) => {
    if (!needsAttention.find(item => item.id === deal.deal_id)) {
      needsAttention.push({
        id: deal.deal_id,
        client_name: deal.client_name,
        employee_name: deal.employee_name,
        reason: 'no_meeting',
        details: `Last meeting ${deal.days_since_meeting} days ago`,
        urgency: 'medium',
      })
    }
  })

  // Sort by urgency (high first)
  return needsAttention.sort((a, b) => {
    const urgencyOrder = { high: 0, medium: 1, low: 2 }
    return urgencyOrder[a.urgency as keyof typeof urgencyOrder] - urgencyOrder[b.urgency as keyof typeof urgencyOrder]
  })
}

async function getRecentActivity() {
  const supabase = await createClient()

  // Get recent activity log entries
  const { data: activities } = await (supabase as any)
    .from('activity_log')
    .select(`
      id,
      activity_type,
      description,
      created_at,
      deals (
        id,
        clients (
          name
        )
      )
    `)
    .order('created_at', { ascending: false })
    .limit(10)

  if (!activities) return []

  // Transform to activity feed format
  return activities.map((activity: any) => ({
    id: activity.id,
    type: mapActivityType(activity.activity_type),
    title: formatActivityTitle(activity.activity_type),
    description: activity.description,
    timestamp: activity.created_at,
    client_name: activity.deals?.clients?.name,
  }))
}

function mapActivityType(type: string): 'transcript' | 'deal_status' | 'hours' | 'scope_change' | 'confidence' {
  if (type.includes('transcript')) return 'transcript'
  if (type.includes('status')) return 'deal_status'
  if (type.includes('hours')) return 'hours'
  if (type.includes('scope')) return 'scope_change'
  return 'confidence'
}

function formatActivityTitle(type: string): string {
  const titles: Record<string, string> = {
    transcript_added: 'New Transcript',
    status_changed: 'Status Changed',
    hours_logged: 'Hours Logged',
    scope_updated: 'Scope Updated',
    confidence_updated: 'Confidence Updated',
  }
  return titles[type] || type.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())
}

export default async function DashboardPage() {
  const stats = await getDashboardStats()
  const needsAttention = await getNeedsAttention()
  const recentActivity = await getRecentActivity()

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-2 text-gray-600">Welcome to Supernal Client OS</p>
      </div>

      {/* Stats Grid */}
      <div className="mb-8 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Pipeline Value"
          value={`$${stats?.totalValue.toLocaleString() || 0}`}
          icon={DollarSign}
          subtitle="Across all deals"
        />
        <StatCard
          title="In Scoping"
          value={stats?.inScoping || 0}
          icon={Briefcase}
          subtitle="Active scoping deals"
        />
        <StatCard
          title="In Delivery"
          value={stats?.inDelivery || 0}
          icon={Rocket}
          subtitle="Active delivery projects"
        />
        <StatCard
          title="Avg Confidence"
          value={`${stats?.avgConfidence || 0}%`}
          icon={TrendingUp}
          subtitle="Across all deals"
        />
      </div>

      {/* Two Column Layout */}
      <div className="grid gap-8 lg:grid-cols-2">
        {/* Needs Attention */}
        <div>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-900">Needs Attention</h2>
            <span className="rounded-full bg-red-100 px-3 py-1 text-sm font-medium text-red-800">
              {needsAttention.length}
            </span>
          </div>
          <NeedsAttentionList items={needsAttention} />
        </div>

        {/* Recent Activity */}
        <div>
          <h2 className="mb-4 text-xl font-semibold text-gray-900">Recent Activity</h2>
          <ActivityFeed activities={recentActivity} />
        </div>
      </div>
    </div>
  )
}
