import { HealthBadge } from '@/components/delivery/health-badge'
import { Building2, Users, Calendar, DollarSign } from 'lucide-react'

interface ClientHeaderProps {
  client: {
    id: string
    name: string
    industry: string
    primary_contact_name: string
  }
  deal?: {
    employee_name: string
    status: string
    estimated_value: number
    phase: string
    confidence_score: number
  }
  healthStatus?: 'on_track' | 'watch' | 'at_risk'
}

const statusLabels: Record<string, string> = {
  in_scoping: 'In Scoping',
  in_delivery: 'In Delivery',
  completed: 'Completed',
  on_hold: 'On Hold',
}

export function ClientHeader({ client, deal, healthStatus }: ClientHeaderProps) {
  return (
    <div className="rounded-lg border bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-indigo-100">
              <Building2 className="h-6 w-6 text-indigo-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{client.name}</h1>
              <p className="text-sm text-gray-600">{client.industry}</p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-gray-400" />
              <div>
                <p className="text-xs text-gray-500">Primary Contact</p>
                <p className="font-medium text-gray-900">{client.primary_contact_name}</p>
              </div>
            </div>

            {deal && (
              <>
                <div className="flex items-center gap-3">
                  <Users className="h-5 w-5 text-gray-400" />
                  <div>
                    <p className="text-xs text-gray-500">Employee</p>
                    <p className="font-medium text-gray-900">{deal.employee_name}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <Calendar className="h-5 w-5 text-gray-400" />
                  <div>
                    <p className="text-xs text-gray-500">Status</p>
                    <p className="font-medium text-gray-900">
                      {statusLabels[deal.status] || deal.status}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <DollarSign className="h-5 w-5 text-gray-400" />
                  <div>
                    <p className="text-xs text-gray-500">Deal Value</p>
                    <p className="font-medium text-gray-900">
                      ${deal.estimated_value.toLocaleString()}
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {healthStatus && (
          <div className="ml-6">
            <HealthBadge status={healthStatus} />
          </div>
        )}
      </div>
    </div>
  )
}
