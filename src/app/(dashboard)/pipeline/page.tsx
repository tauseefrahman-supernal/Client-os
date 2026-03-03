'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { KanbanBoard } from '@/components/pipeline/kanban-board'
import { DealFilters } from '@/components/pipeline/deal-filters'
import { DealSidePanel } from '@/components/pipeline/deal-side-panel'
import { Loader2 } from 'lucide-react'

export type DealStage =
  | 'proposal'
  | 'feasibility'
  | 'technical_sow'
  | 'contracted'
  | 'discovery'
  | 'build'
  | 'testing'
  | 'hypercare'
  | 'maintenance'
  | 'complete'
  | 'churned'

export interface Deal {
  id: string
  client_id: string
  client_name: string
  client_short_name: string | null
  employee_name: string | null
  employee_role: string | null
  status: DealStage
  deal_type: 'persona' | 'custom'
  deal_size: 'S' | 'M' | 'L' | null
  contract_value: number | null
  confidence_score: number | null
  ae_owner: string | null
  pm_owner: string | null
  mason_owner: string | null
  start_date: string | null
  target_completion: string | null
  created_at: string
  updated_at: string
  current_scope_id: string | null
  current_scope_version: number | null
  scoped_hours: number | null
  hours_used: number
  transcript_count: number
  pending_creep_items: number
  last_meeting_date: string | null
  days_in_stage: number
}

export interface FilterState {
  employee: string | null
  confidence: 'high' | 'medium' | 'low' | null
  size: 'S' | 'M' | 'L' | null
  search: string
}

export default function PipelinePage() {
  const [deals, setDeals] = useState<Deal[]>([])
  const [filteredDeals, setFilteredDeals] = useState<Deal[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null)
  const [filters, setFilters] = useState<FilterState>({
    employee: null,
    confidence: null,
    size: null,
    search: '',
  })

  useEffect(() => {
    loadDeals()
  }, [])

  useEffect(() => {
    applyFilters()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deals, filters])

  async function loadDeals() {
    setLoading(true)
    const supabase = createClient()

    try {
      const { data, error } = await (supabase as any)
        .from('v_deal_summary')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error

      setDeals(data || [])
    } catch (error) {
      console.error('Error loading deals:', error)
    } finally {
      setLoading(false)
    }
  }

  function applyFilters() {
    let filtered = [...deals]

    // Filter by employee
    if (filters.employee) {
      filtered = filtered.filter(
        (d) => d.employee_name === filters.employee
      )
    }

    // Filter by confidence level
    if (filters.confidence) {
      filtered = filtered.filter((d) => {
        if (!d.confidence_score) return false
        if (filters.confidence === 'high' && d.confidence_score >= 80) return true
        if (filters.confidence === 'medium' && d.confidence_score >= 50 && d.confidence_score < 80) return true
        if (filters.confidence === 'low' && d.confidence_score < 50) return true
        return false
      })
    }

    // Filter by deal size
    if (filters.size) {
      filtered = filtered.filter((d) => d.deal_size === filters.size)
    }

    // Filter by search term
    if (filters.search) {
      const searchLower = filters.search.toLowerCase()
      filtered = filtered.filter((d) =>
        d.client_name.toLowerCase().includes(searchLower) ||
        d.employee_name?.toLowerCase().includes(searchLower)
      )
    }

    setFilteredDeals(filtered)
  }

  async function handleDealMove(dealId: string, newStage: DealStage) {
    const supabase = createClient()

    try {
      const { error } = await (supabase as any)
        .from('deals')
        .update({ status: newStage, updated_at: new Date().toISOString() })
        .eq('id', dealId)

      if (error) throw error

      // Reload deals to reflect changes
      await loadDeals()
    } catch (error) {
      console.error('Error moving deal:', error)
    }
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="border-b bg-white px-8 py-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Pipeline</h1>
            <p className="mt-1 text-sm text-gray-500">
              {filteredDeals.length} deal{filteredDeals.length !== 1 ? 's' : ''} in pipeline
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="border-b bg-white px-8 py-4">
        <DealFilters
          filters={filters}
          onFiltersChange={setFilters}
          deals={deals}
        />
      </div>

      {/* Kanban Board */}
      <div className="flex-1 overflow-hidden bg-gray-50 px-8 py-6">
        <KanbanBoard
          deals={filteredDeals}
          onDealMove={handleDealMove}
          onDealClick={setSelectedDeal}
        />
      </div>

      {/* Side Panel */}
      {selectedDeal && (
        <DealSidePanel
          deal={selectedDeal}
          onClose={() => setSelectedDeal(null)}
          onUpdate={loadDeals}
        />
      )}
    </div>
  )
}
