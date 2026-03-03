import Link from 'next/link'
import { AlertCircle, Clock, TrendingDown } from 'lucide-react'

interface NeedsAttentionItem {
  id: string
  client_name: string
  employee_name: string
  reason: 'low_confidence' | 'at_risk' | 'no_meeting' | 'scope_creep'
  details: string
  urgency: 'high' | 'medium' | 'low'
}

interface NeedsAttentionListProps {
  items: NeedsAttentionItem[]
}

const reasonIcons = {
  low_confidence: TrendingDown,
  at_risk: AlertCircle,
  no_meeting: Clock,
  scope_creep: AlertCircle,
}

const reasonLabels = {
  low_confidence: 'Low Confidence',
  at_risk: 'At Risk',
  no_meeting: 'No Recent Meeting',
  scope_creep: 'Pending Scope Creep',
}

const urgencyColors = {
  high: 'bg-red-100 text-red-800 border-red-200',
  medium: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  low: 'bg-blue-100 text-blue-800 border-blue-200',
}

export function NeedsAttentionList({ items }: NeedsAttentionListProps) {
  if (items.length === 0) {
    return (
      <div className="rounded-lg border bg-white p-8 text-center">
        <p className="text-gray-500">All clear! Nothing needs immediate attention.</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const Icon = reasonIcons[item.reason]
        return (
          <Link
            key={item.id}
            href={`/clients/${item.id}`}
            className="block rounded-lg border bg-white p-4 transition-shadow hover:shadow-md"
          >
            <div className="flex items-start gap-4">
              <div className={`rounded-full p-2 ${urgencyColors[item.urgency]}`}>
                <Icon className="h-4 w-4" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-gray-900">{item.client_name}</h3>
                  <span className="text-sm text-gray-500">{item.employee_name}</span>
                </div>
                <p className="mt-1 text-sm font-medium text-gray-700">
                  {reasonLabels[item.reason]}
                </p>
                <p className="mt-1 text-sm text-gray-600">{item.details}</p>
              </div>
            </div>
          </Link>
        )
      })}
    </div>
  )
}
