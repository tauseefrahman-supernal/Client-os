interface HoursProgressProps {
  hoursUsed: number
  scopedHours: number
}

export function HoursProgress({ hoursUsed, scopedHours }: HoursProgressProps) {
  const percentage = scopedHours > 0 ? Math.round((hoursUsed / scopedHours) * 100) : 0

  // Determine color based on percentage
  const getColorClass = () => {
    if (percentage >= 90) return 'bg-red-500'
    if (percentage >= 75) return 'bg-yellow-500'
    return 'bg-green-500'
  }

  const getTextColorClass = () => {
    if (percentage >= 90) return 'text-red-700'
    if (percentage >= 75) return 'text-yellow-700'
    return 'text-green-700'
  }

  return (
    <div className="w-full">
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className={`font-medium ${getTextColorClass()}`}>
          {Math.round(hoursUsed)} / {scopedHours} hrs
        </span>
        <span className={`font-medium ${getTextColorClass()}`}>
          {percentage}%
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-gray-200">
        <div
          className={`h-2 rounded-full transition-all ${getColorClass()}`}
          style={{ width: `${Math.min(percentage, 100)}%` }}
        />
      </div>
    </div>
  )
}
