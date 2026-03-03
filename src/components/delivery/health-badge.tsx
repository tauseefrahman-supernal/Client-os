interface HealthBadgeProps {
  status: 'on_track' | 'watch' | 'at_risk'
}

const statusConfig = {
  on_track: {
    label: 'On Track',
    className: 'bg-green-100 text-green-800 border-green-200',
  },
  watch: {
    label: 'Watch',
    className: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  },
  at_risk: {
    label: 'At Risk',
    className: 'bg-red-100 text-red-800 border-red-200',
  },
}

export function HealthBadge({ status }: HealthBadgeProps) {
  const config = statusConfig[status]

  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${config.className}`}
    >
      {config.label}
    </span>
  )
}
