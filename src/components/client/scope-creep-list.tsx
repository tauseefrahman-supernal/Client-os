'use client'

import { useState } from 'react'
import { AlertCircle, Clock, FileText, CheckCircle, XCircle } from 'lucide-react'

interface ScopeCreepItem {
  id: string
  description: string
  hours_impact: number | null
  status: 'pending' | 'accepted' | 'declined' | 'deferred'
  source_transcript_id?: string
  source_transcript_title?: string
  created_at: string
}

interface ScopeCreepListProps {
  items: ScopeCreepItem[]
  onAccept?: (id: string) => Promise<void>
  onDecline?: (id: string) => Promise<void>
  onDefer?: (id: string) => Promise<void>
}

const statusConfig = {
  pending: { icon: Clock, label: 'Pending', color: 'text-yellow-600' },
  accepted: { icon: CheckCircle, label: 'Accepted', color: 'text-green-600' },
  declined: { icon: XCircle, label: 'Declined', color: 'text-red-600' },
  deferred: { icon: Clock, label: 'Deferred', color: 'text-gray-600' },
}

export function ScopeCreepList({ items, onAccept, onDecline, onDefer }: ScopeCreepListProps) {
  const [loadingId, setLoadingId] = useState<string | null>(null)

  const handleAction = async (
    id: string,
    action: ((id: string) => Promise<void>) | undefined
  ) => {
    if (!action) return
    setLoadingId(id)
    try {
      await action(id)
    } finally {
      setLoadingId(null)
    }
  }

  if (items.length === 0) {
    return (
      <div className="rounded-lg border bg-white p-8 text-center">
        <AlertCircle className="mx-auto h-12 w-12 text-gray-400" />
        <p className="mt-2 text-gray-500">No scope change requests</p>
      </div>
    )
  }

  const pendingItems = items.filter((item) => item.status === 'pending')
  const resolvedItems = items.filter((item) => item.status !== 'pending')

  const formatImpact = (hours_impact: number | null) => {
    if (hours_impact == null) return 'Impact: not estimated'
    return `Impact: +${hours_impact} hours`
  }

  return (
    <div className="space-y-6">
      {/* Pending Items */}
      {pendingItems.length > 0 && (
        <div>
          <h3 className="mb-3 text-lg font-semibold text-gray-900">
            Pending Approval ({pendingItems.length})
          </h3>
          <div className="space-y-3">
            {pendingItems.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-yellow-200 bg-yellow-50 p-4"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-yellow-100">
                    <AlertCircle className="h-5 w-5 text-yellow-600" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{item.description}</p>
                    <div className="mt-2 flex items-center gap-4 text-sm text-gray-600">
                      <span className="font-medium">
                        {formatImpact(item.hours_impact)}
                      </span>
                      {item.source_transcript_title && (
                        <span className="flex items-center gap-1">
                          <FileText className="h-4 w-4" />
                          {item.source_transcript_title}
                        </span>
                      )}
                    </div>
                    <div className="mt-4 flex gap-2">
                      <button
                        onClick={() => handleAction(item.id, onAccept)}
                        disabled={loadingId === item.id}
                        className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
                      >
                        Accept
                      </button>
                      <button
                        onClick={() => handleAction(item.id, onDefer)}
                        disabled={loadingId === item.id}
                        className="rounded-lg bg-gray-600 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 disabled:opacity-50"
                      >
                        Defer
                      </button>
                      <button
                        onClick={() => handleAction(item.id, onDecline)}
                        disabled={loadingId === item.id}
                        className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Resolved Items */}
      {resolvedItems.length > 0 && (
        <div>
          <h3 className="mb-3 text-lg font-semibold text-gray-900">
            History ({resolvedItems.length})
          </h3>
          <div className="space-y-2">
            {resolvedItems.map((item) => {
              const config = statusConfig[item.status]
              const Icon = config.icon
              return (
                <div key={item.id} className="rounded-lg border bg-white p-4">
                  <div className="flex items-start gap-3">
                    <Icon className={`h-5 w-5 ${config.color}`} />
                    <div className="flex-1">
                      <p className="text-gray-900">{item.description}</p>
                      <div className="mt-1 flex items-center gap-4 text-sm text-gray-500">
                        <span>{formatImpact(item.hours_impact)}</span>
                        <span className={config.color}>{config.label}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
