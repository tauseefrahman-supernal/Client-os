import { formatDistanceToNow } from 'date-fns'
import { FileText, Users, Clock, DollarSign, AlertCircle } from 'lucide-react'

interface Activity {
  id: string
  type: 'transcript' | 'deal_status' | 'hours' | 'scope_change' | 'confidence'
  title: string
  description: string
  timestamp: string
  client_name?: string
}

interface ActivityFeedProps {
  activities: Activity[]
}

const activityIcons = {
  transcript: FileText,
  deal_status: Users,
  hours: Clock,
  scope_change: AlertCircle,
  confidence: DollarSign,
}

const activityColors = {
  transcript: 'bg-blue-100 text-blue-600',
  deal_status: 'bg-green-100 text-green-600',
  hours: 'bg-purple-100 text-purple-600',
  scope_change: 'bg-orange-100 text-orange-600',
  confidence: 'bg-indigo-100 text-indigo-600',
}

export function ActivityFeed({ activities }: ActivityFeedProps) {
  if (activities.length === 0) {
    return (
      <div className="rounded-lg border bg-white p-8 text-center">
        <p className="text-gray-500">No recent activity</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {activities.map((activity) => {
        const Icon = activityIcons[activity.type]
        const colorClass = activityColors[activity.type]

        return (
          <div key={activity.id} className="flex gap-4 rounded-lg border bg-white p-4">
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${colorClass}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-medium text-gray-900">{activity.title}</p>
                  {activity.client_name && (
                    <p className="text-sm text-gray-600">{activity.client_name}</p>
                  )}
                </div>
                <span className="text-sm text-gray-500">
                  {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                </span>
              </div>
              <p className="mt-1 text-sm text-gray-600">{activity.description}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
