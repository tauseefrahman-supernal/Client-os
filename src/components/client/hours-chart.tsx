'use client'

import { TrendingUp } from 'lucide-react'

interface HoursChartProps {
  scopedHours: number
  hoursUsed: number
}

export function HoursChart({ scopedHours, hoursUsed }: HoursChartProps) {
  const percentage = scopedHours > 0 ? Math.round((hoursUsed / scopedHours) * 100) : 0

  return (
    <div className="rounded-lg border bg-white p-6">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">Hours Burndown</h3>
        <TrendingUp className="h-5 w-5 text-gray-400" />
      </div>

      <div className="space-y-4">
        <div className="flex items-baseline justify-between">
          <div>
            <p className="text-3xl font-bold text-gray-900">
              {Math.round(hoursUsed)}
            </p>
            <p className="text-sm text-gray-600">Hours Used</p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-bold text-gray-900">{scopedHours}</p>
            <p className="text-sm text-gray-600">Scoped Hours</p>
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-medium text-gray-700">Progress</span>
            <span className="font-medium text-gray-900">{percentage}%</span>
          </div>
          <div className="h-4 w-full rounded-full bg-gray-200">
            <div
              className={`h-4 rounded-full transition-all ${
                percentage >= 90
                  ? 'bg-red-500'
                  : percentage >= 75
                  ? 'bg-yellow-500'
                  : 'bg-green-500'
              }`}
              style={{ width: `${Math.min(percentage, 100)}%` }}
            />
          </div>
        </div>

        <div className="pt-2 text-center text-sm text-gray-500">
          {percentage >= 90 ? (
            <span className="font-medium text-red-600">⚠️ Approaching budget limit</span>
          ) : percentage >= 75 ? (
            <span className="font-medium text-yellow-600">⚠️ Watch budget closely</span>
          ) : (
            <span className="font-medium text-green-600">✓ On track</span>
          )}
        </div>
      </div>

      <div className="mt-6 border-t pt-4">
        <p className="text-xs text-gray-500">
          Full burndown chart with weekly trends coming soon
        </p>
      </div>
    </div>
  )
}
