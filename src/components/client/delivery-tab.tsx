import { ModuleProgressList } from './module-progress-list'
import { HoursBurndownChart } from './hours-burndown-chart'
import { ScopeCreepList } from './scope-creep-list'

interface DeliveryTabProps {
  modules: any[]
  hoursUsed: Record<string, number>
  scopedHours: number
  totalHoursUsed: number
  scopeCreepItems: any[]
  hoursEntries: any[]
  onAcceptCreep?: (id: string) => Promise<void>
  onDeclineCreep?: (id: string) => Promise<void>
  onDeferCreep?: (id: string) => Promise<void>
}

export function DeliveryTab({
  modules,
  hoursUsed,
  scopedHours,
  totalHoursUsed,
  scopeCreepItems,
  hoursEntries,
  onAcceptCreep,
  onDeclineCreep,
  onDeferCreep,
}: DeliveryTabProps) {
  return (
    <div className="space-y-8">
      {/* Hours Overview */}
      <div>
        <HoursBurndownChart hoursEntries={hoursEntries} scopedHours={scopedHours} />
      </div>

      {/* Module Progress */}
      <div>
        <h2 className="mb-4 text-xl font-semibold text-gray-900">Module Progress</h2>
        <ModuleProgressList modules={modules} hoursUsed={hoursUsed} />
      </div>

      {/* Scope Creep */}
      <div>
        <h2 className="mb-4 text-xl font-semibold text-gray-900">Scope Changes</h2>
        <ScopeCreepList
          items={scopeCreepItems}
          onAccept={onAcceptCreep}
          onDecline={onDeclineCreep}
          onDefer={onDeferCreep}
        />
      </div>
    </div>
  )
}
