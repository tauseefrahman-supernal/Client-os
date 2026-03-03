import { Deal } from '@/app/(dashboard)/pipeline/page'
import { Calendar, Clock, DollarSign, TrendingUp, User } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

interface DealCardProps {
  deal: Deal
  isDragging: boolean
  onDragStart: () => void
  onDragEnd: () => void
  onClick: () => void
}

export function DealCard({ deal, isDragging, onDragStart, onDragEnd, onClick }: DealCardProps) {
  function getConfidenceBadge(score: number | null) {
    if (!score) return { label: 'N/A', color: 'bg-gray-100 text-gray-700' }
    if (score >= 80) return { label: `${score}%`, color: 'bg-green-100 text-green-700' }
    if (score >= 50) return { label: `${score}%`, color: 'bg-yellow-100 text-yellow-700' }
    return { label: `${score}%`, color: 'bg-red-100 text-red-700' }
  }

  function getSizeBadge(size: 'S' | 'M' | 'L' | null) {
    if (!size) return null
    const colors = {
      S: 'bg-blue-100 text-blue-700',
      M: 'bg-indigo-100 text-indigo-700',
      L: 'bg-purple-100 text-purple-700',
    }
    return { label: size, color: colors[size] }
  }

  function formatCurrency(value: number | null) {
    if (!value) return 'N/A'
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value)
  }

  const confidence = getConfidenceBadge(deal.confidence_score)
  const size = getSizeBadge(deal.deal_size)

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
      className={`cursor-pointer rounded-lg border bg-white p-4 shadow-sm transition-all hover:shadow-md ${
        isDragging ? 'opacity-50' : ''
      }`}
    >
      {/* Header */}
      <div className="mb-3">
        <h4 className="font-semibold text-gray-900 line-clamp-1">
          {deal.client_short_name || deal.client_name}
        </h4>
        <p className="mt-1 text-xs text-gray-500 line-clamp-1">
          {deal.employee_name || 'Unassigned'}
        </p>
      </div>

      {/* Badges */}
      <div className="mb-3 flex flex-wrap gap-2">
        <Badge className={confidence.color}>{confidence.label}</Badge>
        {size && <Badge className={size.color}>{size.label}</Badge>}
        {deal.deal_type && (
          <Badge variant="outline" className="text-xs">
            {deal.deal_type === 'persona' ? 'Persona' : 'Custom'}
          </Badge>
        )}
      </div>

      {/* Stats */}
      <div className="space-y-2 text-xs text-gray-600">
        {/* Value */}
        {deal.contract_value && (
          <div className="flex items-center gap-2">
            <DollarSign className="h-3.5 w-3.5" />
            <span>{formatCurrency(deal.contract_value)}</span>
          </div>
        )}

        {/* Days in Stage */}
        <div className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5" />
          <span>{deal.days_in_stage} day{deal.days_in_stage !== 1 ? 's' : ''} in stage</span>
        </div>

        {/* Scoped Hours */}
        {deal.scoped_hours && (
          <div className="flex items-center gap-2">
            <TrendingUp className="h-3.5 w-3.5" />
            <span>
              {deal.hours_used}/{deal.scoped_hours} hrs
            </span>
          </div>
        )}

        {/* Last Meeting */}
        {deal.last_meeting_date && (
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5" />
            <span>
              Last: {new Date(deal.last_meeting_date).toLocaleDateString()}
            </span>
          </div>
        )}

        {/* Owner */}
        {deal.ae_owner && (
          <div className="flex items-center gap-2">
            <User className="h-3.5 w-3.5" />
            <span className="truncate">{deal.ae_owner}</span>
          </div>
        )}
      </div>

      {/* Indicators */}
      <div className="mt-3 flex items-center gap-2 border-t pt-3">
        {deal.transcript_count > 0 && (
          <span className="text-xs text-gray-500">
            {deal.transcript_count} transcript{deal.transcript_count !== 1 ? 's' : ''}
          </span>
        )}
        {deal.pending_creep_items > 0 && (
          <span className="text-xs font-medium text-orange-600">
            {deal.pending_creep_items} pending change{deal.pending_creep_items !== 1 ? 's' : ''}
          </span>
        )}
      </div>
    </div>
  )
}
