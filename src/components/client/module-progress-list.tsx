import { CheckCircle, Circle, AlertCircle } from 'lucide-react'

interface ModuleProgressListProps {
  modules: {
    id: string
    module_number: string
    name: string
    objective: string | null
    hours_estimate: number
    hours_confidence: 'high' | 'medium' | 'low'
    sort_order: number
  }[]
  hoursUsed: Record<string, number>
}

export function ModuleProgressList({ modules, hoursUsed }: ModuleProgressListProps) {
  if (modules.length === 0) {
    return (
      <div className="rounded-lg border bg-white p-8 text-center">
        <p className="text-gray-500">No modules defined for this project</p>
      </div>
    )
  }

  const sortedModules = [...modules].sort((a, b) => a.sort_order - b.sort_order)

  return (
    <div className="space-y-3">
      {sortedModules.map((module, index) => {
        const used = hoursUsed[module.id] || 0
        const percentage = module.hours_estimate > 0
          ? Math.round((used / module.hours_estimate) * 100)
          : 0

        const getStatusIcon = () => {
          if (percentage >= 100) return <CheckCircle className="h-5 w-5 text-green-600" />
          if (percentage >= 75) return <AlertCircle className="h-5 w-5 text-yellow-600" />
          return <Circle className="h-5 w-5 text-gray-400" />
        }

        const getProgressColor = () => {
          if (percentage >= 100) return 'bg-green-500'
          if (percentage >= 90) return 'bg-red-500'
          if (percentage >= 75) return 'bg-yellow-500'
          return 'bg-indigo-500'
        }

        const getConfidenceLabel = () => {
          if (module.hours_confidence === 'high') return 'High'
          if (module.hours_confidence === 'medium') return 'Medium'
          return 'Low'
        }

        const getConfidenceColor = () => {
          if (module.hours_confidence === 'high') return 'text-green-600'
          if (module.hours_confidence === 'medium') return 'text-yellow-600'
          return 'text-red-600'
        }

        return (
          <div key={module.id} className="rounded-lg border bg-white p-4">
            <div className="flex items-start gap-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 font-semibold text-gray-600">
                {index + 1}
              </div>
              <div className="flex-1">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-semibold text-gray-900">
                      {module.module_number ? `${module.module_number} — ` : ''}
                      {module.name}
                    </h4>
                    {module.objective && (
                      <p className="mt-1 text-sm text-gray-600">{module.objective}</p>
                    )}
                  </div>
                  {getStatusIcon()}
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-gray-500">Hours</p>
                    <p className="text-sm font-medium text-gray-900">
                      {Math.round(used)} / {module.hours_estimate} hrs
                    </p>
                    <div className="mt-1 h-1.5 w-full rounded-full bg-gray-200">
                      <div
                        className={`h-1.5 rounded-full transition-all ${getProgressColor()}`}
                        style={{ width: `${Math.min(percentage, 100)}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Progress</p>
                    <p className="text-sm font-medium text-gray-900">
                      {percentage}%
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Confidence</p>
                    <p className={`text-sm font-medium ${getConfidenceColor()}`}>
                      {getConfidenceLabel()}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
