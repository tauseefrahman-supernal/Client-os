interface ProjectTimelineProps {
  currentPhase: 'discovery' | 'build' | 'testing' | 'hypercare'
  hoursPercent: number
}

const phases = [
  { id: 'discovery', label: 'Discovery' },
  { id: 'build', label: 'Build' },
  { id: 'testing', label: 'Testing' },
  { id: 'hypercare', label: 'Hypercare' },
]

export function ProjectTimeline({ currentPhase, hoursPercent }: ProjectTimelineProps) {
  const currentIndex = phases.findIndex((p) => p.id === currentPhase)

  return (
    <div className="flex items-center gap-1">
      {phases.map((phase, index) => {
        const isActive = index === currentIndex
        const isPast = index < currentIndex
        const isFuture = index > currentIndex

        return (
          <div key={phase.id} className="flex items-center">
            {/* Phase indicator */}
            <div
              className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-600 text-white ring-2 ring-indigo-300 ring-offset-1'
                  : isPast
                    ? 'bg-green-500 text-white'
                    : 'bg-gray-200 text-gray-400'
              }`}
              title={phase.label}
            >
              {isPast ? '✓' : index + 1}
            </div>

            {/* Connector line (except after last phase) */}
            {index < phases.length - 1 && (
              <div
                className={`h-0.5 w-8 transition-colors ${
                  isPast ? 'bg-green-500' : 'bg-gray-200'
                }`}
              />
            )}
          </div>
        )
      })}

      {/* Progress percentage indicator */}
      <div className="ml-2 text-xs font-medium text-gray-600">
        {hoursPercent}%
      </div>
    </div>
  )
}
