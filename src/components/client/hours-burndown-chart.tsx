'use client'

import { useMemo } from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts'
import { format, startOfWeek, parseISO } from 'date-fns'

interface HoursEntry {
  date: string
  hours: number
  description: string
  user_name: string
}

interface HoursBurndownChartProps {
  hoursEntries: HoursEntry[]
  scopedHours: number
}

export function HoursBurndownChart({ hoursEntries, scopedHours }: HoursBurndownChartProps) {
  const chartData = useMemo(() => {
    if (hoursEntries.length === 0) return []

    // Sort entries by date
    const sortedEntries = [...hoursEntries].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    )

    // Group by week
    const weeklyData: Record<string, { hours: number; date: Date }> = {}

    sortedEntries.forEach((entry) => {
      const date = parseISO(entry.date)
      const weekStart = startOfWeek(date, { weekStartsOn: 1 }) // Monday
      const weekKey = format(weekStart, 'yyyy-MM-dd')

      if (!weeklyData[weekKey]) {
        weeklyData[weekKey] = { hours: 0, date: weekStart }
      }
      weeklyData[weekKey].hours += entry.hours
    })

    // Convert to cumulative data
    let cumulative = 0
    const chartPoints = Object.entries(weeklyData)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([_, data]) => {
        cumulative += data.hours
        return {
          week: format(data.date, 'MMM d'),
          hours: Math.round(cumulative * 10) / 10,
          scopedHours,
        }
      })

    return chartPoints
  }, [hoursEntries, scopedHours])

  const totalHours = useMemo(() => {
    return hoursEntries.reduce((sum, entry) => sum + entry.hours, 0)
  }, [hoursEntries])

  const percentage = scopedHours > 0 ? Math.round((totalHours / scopedHours) * 100) : 0

  if (hoursEntries.length === 0) {
    return (
      <div className="rounded-lg border bg-white p-8 text-center">
        <p className="text-gray-500">
          No hours data available for this project yet. Once hours are logged in SuperOps and
          imported, this chart will show burn against the scoped budget.
        </p>
      </div>
    )
  }

  const getStatusColor = () => {
    if (percentage >= 90) return 'text-red-600'
    if (percentage >= 75) return 'text-yellow-600'
    return 'text-green-600'
  }

  const getStatusMessage = () => {
    if (percentage >= 90) return '⚠️ Approaching budget limit'
    if (percentage >= 75) return '⚠️ Watch budget closely'
    return '✓ On track'
  }

  return (
    <div className="rounded-lg border bg-white p-6">
      <div className="mb-6">
        <h3 className="text-lg font-semibold text-gray-900">Hours Burndown</h3>
        <p className="text-sm text-gray-600">Weekly cumulative hours tracking</p>
      </div>

      {/* Summary stats */}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div>
          <p className="text-sm text-gray-600">Total Hours Used</p>
          <p className="text-2xl font-bold text-gray-900">{Math.round(totalHours)}</p>
        </div>
        <div>
          <p className="text-sm text-gray-600">Scoped Hours</p>
          <p className="text-2xl font-bold text-gray-900">{scopedHours}</p>
        </div>
        <div>
          <p className="text-sm text-gray-600">Budget Status</p>
          <p className={`text-2xl font-bold ${getStatusColor()}`}>{percentage}%</p>
        </div>
      </div>

      {/* Status message */}
      <div className="mb-6">
        <p className={`text-sm font-medium ${getStatusColor()}`}>
          {getStatusMessage()}
        </p>
      </div>

      {/* Chart */}
      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis
              dataKey="week"
              stroke="#6b7280"
              style={{ fontSize: '12px' }}
            />
            <YAxis
              stroke="#6b7280"
              style={{ fontSize: '12px' }}
              label={{ value: 'Hours', angle: -90, position: 'insideLeft', style: { fontSize: '12px' } }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'white',
                border: '1px solid #e5e7eb',
                borderRadius: '8px',
                fontSize: '12px',
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: '12px' }}
            />

            {/* Scoped hours reference line */}
            <ReferenceLine
              y={scopedHours}
              stroke="#ef4444"
              strokeDasharray="5 5"
              label={{
                value: 'Budget Limit',
                position: 'right',
                fill: '#ef4444',
                fontSize: 12,
              }}
            />

            {/* Actual hours line */}
            <Line
              type="monotone"
              dataKey="hours"
              stroke="#6366f1"
              strokeWidth={3}
              dot={{ fill: '#6366f1', r: 4 }}
              name="Cumulative Hours"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Weekly breakdown */}
      <div className="mt-6 border-t pt-4">
        <h4 className="mb-3 text-sm font-semibold text-gray-900">Weekly Breakdown</h4>
        <div className="max-h-48 overflow-y-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-3 py-2 text-left font-medium text-gray-700">Week</th>
                <th className="px-3 py-2 text-right font-medium text-gray-700">Hours</th>
                <th className="px-3 py-2 text-right font-medium text-gray-700">Cumulative</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {chartData.map((data, index) => {
                const weeklyHours = index === 0
                  ? data.hours
                  : data.hours - chartData[index - 1].hours
                return (
                  <tr key={data.week}>
                    <td className="px-3 py-2 text-gray-900">{data.week}</td>
                    <td className="px-3 py-2 text-right text-gray-900">
                      +{Math.round(weeklyHours * 10) / 10}
                    </td>
                    <td className="px-3 py-2 text-right font-medium text-gray-900">
                      {data.hours}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
