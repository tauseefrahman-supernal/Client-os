'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { ClientHeader } from '@/components/client/client-header'
import { DeliveryTab } from '@/components/client/delivery-tab'
import { TranscriptTimeline } from '@/components/client/transcript-timeline'
import { WeeklyDigest } from '@/components/client/weekly-digest'
import { ClientQueryInterface } from '@/components/client/client-query-interface'
import { WeeklyDigestCard } from '@/components/client/weekly-digest-card'
import { ScopeCreepAlerts } from '@/components/client/scope-creep-alerts'
import { Loader2 } from 'lucide-react'

type TabType = 'overview' | 'delivery' | 'transcripts' | 'scoping' | 'activity' | 'ai'

interface Client {
  id: string
  name: string
  industry?: string
  primary_contact_name?: string
}

interface Deal {
  id: string
  client_id: string
  employee_name: string | null
  status: string
  estimated_hours?: number | null
}

type HealthStatus = 'on_track' | 'watch' | 'at_risk' | null

interface ScopeVersion {
  id: string
  version_number: number
  total_hours: number | null
}

interface Module {
  id: string
  module_number: string
  name: string
  objective: string | null
  hours_estimate: number
  hours_confidence: 'high' | 'medium' | 'low'
  sort_order: number
}

interface Transcript {
  id: string
  title: string
  meeting_date: string
  duration_minutes: number
  participants: string[]
  full_text: string
  summary: string | null
  action_items: string[] | null
}

type ChangeRequestStatus = 'pending' | 'accepted' | 'declined' | 'deferred'

interface ChangeRequestWithTranscriptTitle {
  id: string
  description: string
  hours_impact: number | null
  status: ChangeRequestStatus
  transcript_id: string | null
  created_at: string
  source_transcript_title?: string
}

interface HoursEntry {
  id: string
  deal_id: string
  module_id: string | null
  date: string
  hours: number
  description: string | null
  worker_name: string | null
}

export default function ClientDetailPage() {
  const params = useParams()
  const clientId = params.id as string

  const [activeTab, setActiveTab] = useState<TabType>('delivery')
  const [loading, setLoading] = useState(true)
  const [client, setClient] = useState<Client | null>(null)
  const [deal, setDeal] = useState<Deal | null>(null)
  const [healthStatus, setHealthStatus] = useState<HealthStatus>(null)
  const [modules, setModules] = useState<Module[]>([])
  const [hoursData, setHoursData] = useState<Record<string, number>>({})
  const [scopeCreep, setScopeCreep] = useState<ChangeRequestWithTranscriptTitle[]>([])
  const [transcripts, setTranscripts] = useState<Transcript[]>([])
  const [hoursEntries, setHoursEntries] = useState<HoursEntry[]>([])

  useEffect(() => {
    loadClientData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId])

  async function loadClientData() {
    setLoading(true)
    const supabase = createClient()

    try {
      // Get client info
      const { data: clientData } = await (supabase as any)
        .from('clients')
        .select('*')
        .eq('id', clientId)
        .single()

      setClient(clientData)

      // Get active deal
      const { data: dealData } = await (supabase as any)
        .from('deals')
        .select('*')
        .eq('client_id', clientId)
        .order('created_at', { ascending: false })
        .limit(1)
        .single()

      setDeal(dealData)

      if (dealData) {
        // Get health status from delivery health view
        const { data: healthData } = await (supabase as any)
          .from('v_delivery_health')
          .select('health_status')
          .eq('deal_id', dealData.id)
          .single()

        setHealthStatus(healthData?.health_status || null)

        // Get current published scope version (latest) and its modules
        const { data: scopeData } = await (supabase as any)
          .from('scope_versions')
          .select('id, version_number, total_hours')
          .eq('deal_id', dealData.id)
          .eq('status', 'published')
          .order('version_number', { ascending: false })
          .limit(1)
          .maybeSingle()

        let modulesData: Module[] = []

        if (scopeData) {
          const { data } = await (supabase as any)
            .from('modules')
            .select('*')
            .eq('scope_version_id', (scopeData as ScopeVersion).id)
            .order('sort_order')

          modulesData = (data || []) as Module[]
          setModules(modulesData)
        } else {
          setModules([])
        }

        // Get hours entries once for this deal
        const { data: hoursRows } = await (supabase as any)
          .from('hours_entries')
          .select('*')
          .eq('deal_id', dealData.id)
          .order('date', { ascending: true })

        const typedHoursEntries = (hoursRows || []) as HoursEntry[]
        setHoursEntries(typedHoursEntries)

        // Build module → hours map from hours_entries.module_id
        const hoursPerModule: Record<string, number> = {}
        for (const entry of typedHoursEntries) {
          if (entry.module_id) {
            hoursPerModule[entry.module_id] =
              (hoursPerModule[entry.module_id] || 0) + entry.hours
          }
        }
        setHoursData(hoursPerModule)

        // Get scope creep items
        const { data: creepData } = await (supabase as any)
          .from('change_requests')
          .select(`
            *,
            transcripts (
              title
            )
          `)
          .eq('deal_id', dealData.id)
          .order('created_at', { ascending: false })

        const creepItems: ChangeRequestWithTranscriptTitle[] = (creepData || []).map(
          (item: any) => ({
            id: item.id as string,
            description: item.description as string,
            hours_impact: item.hours_impact ?? null,
            status: item.status as ChangeRequestStatus,
            transcript_id: item.transcript_id ?? null,
            created_at: item.created_at as string,
            source_transcript_title: item.transcripts?.title as string | undefined,
          })
        )
        setScopeCreep(creepItems)

        // Get transcripts
        const { data: transcriptData } = await (supabase as any)
          .from('transcripts')
          .select('*')
          .eq('deal_id', dealData.id)
          .order('meeting_date', { ascending: false })

        const transcriptsWithFlags: Transcript[] = (transcriptData || []).map(
          (t: any) => ({
            id: t.id as string,
            title: t.title as string,
            meeting_date: t.meeting_date as string,
            duration_minutes: t.duration_minutes as number,
            participants: t.participants || [],
            full_text: t.full_text || '',
            summary: t.summary ?? null,
            action_items: t.action_items ?? null,
            has_scope_changes: creepItems.some(
              (c) => c.transcript_id && c.transcript_id === t.id
            ),
          })
        )

        setTranscripts(transcriptsWithFlags)
      }
    } catch (error) {
      console.error('Error loading client data:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleAcceptCreep = async (id: string) => {
    const supabase = createClient()
    await (supabase as any)
      .from('change_requests')
      .update({ status: 'accepted' })
      .eq('id', id)
    loadClientData()
  }

  const handleDeclineCreep = async (id: string) => {
    const supabase = createClient()
    await (supabase as any)
      .from('change_requests')
      .update({ status: 'declined' })
      .eq('id', id)
    loadClientData()
  }

  const handleDeferCreep = async (id: string) => {
    const supabase = createClient()
    await (supabase as any)
      .from('change_requests')
      .update({ status: 'deferred' })
      .eq('id', id)
    loadClientData()
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    )
  }

  if (!client) {
    return (
      <div className="p-8">
        <div className="rounded-lg border bg-white p-12 text-center">
          <p className="text-gray-500">Client not found</p>
        </div>
      </div>
    )
  }

  const tabs: { id: TabType; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'delivery', label: 'Delivery' },
    { id: 'transcripts', label: 'Transcripts' },
    { id: 'scoping', label: 'Scoping' },
    { id: 'ai', label: 'AI Assistant' },
    { id: 'activity', label: 'Activity' },
  ]

  const totalHoursUsed = Object.values(hoursData).reduce(
    (sum: number, hours: any) => sum + hours,
    0
  )

  return (
    <div className="p-8">
      <div className="mb-6">
        <ClientHeader client={client} deal={deal} healthStatus={healthStatus} />
      </div>

      {/* Tabs */}
      <div className="mb-6 border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap border-b-2 px-1 py-4 text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'overview' && deal && (
          <WeeklyDigest dealId={deal.id} />
        )}

        {activeTab === 'delivery' && deal && (
          <DeliveryTab
            modules={modules}
            hoursUsed={hoursData}
            scopedHours={deal.estimated_hours || 0}
            totalHoursUsed={totalHoursUsed}
            scopeCreepItems={scopeCreep}
            hoursEntries={hoursEntries}
            onAcceptCreep={handleAcceptCreep}
            onDeclineCreep={handleDeclineCreep}
            onDeferCreep={handleDeferCreep}
          />
        )}

        {activeTab === 'transcripts' && (
          <TranscriptTimeline transcripts={transcripts} />
        )}

        {activeTab === 'ai' && (
          <div className="space-y-6">
            {/* AI Query Interface */}
            <ClientQueryInterface
              clientId={clientId}
              clientName={client.name}
            />

            {/* Weekly Digest Generator */}
            {deal && (
              <WeeklyDigestCard clientId={clientId} weekOffset={0} />
            )}

            {/* Scope Creep Detection */}
            {deal && <ScopeCreepAlerts clientId={clientId} />}
          </div>
        )}

        {activeTab === 'scoping' && (
          <div className="rounded-lg border bg-white p-8 text-center">
            <p className="text-gray-500">Scoping tab coming soon</p>
          </div>
        )}

        {activeTab === 'activity' && (
          <div className="rounded-lg border bg-white p-8 text-center">
            <p className="text-gray-500">Activity tab coming soon</p>
          </div>
        )}
      </div>
    </div>
  )
}
