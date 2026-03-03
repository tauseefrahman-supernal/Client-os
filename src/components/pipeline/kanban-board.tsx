import { useState } from 'react'
import { Deal, DealStage } from '@/app/(dashboard)/pipeline/page'
import { DealCard } from './deal-card'

interface KanbanBoardProps {
  deals: Deal[]
  onDealMove: (dealId: string, newStage: DealStage) => void
  onDealClick: (deal: Deal) => void
}

interface KanbanColumn {
  id: DealStage
  title: string
  description: string
  bgColor: string
}

const columns: KanbanColumn[] = [
  {
    id: 'proposal',
    title: 'Proposal',
    description: 'Initial proposal stage',
    bgColor: 'bg-gray-100',
  },
  {
    id: 'feasibility',
    title: 'Feasibility',
    description: 'Technical feasibility review',
    bgColor: 'bg-blue-50',
  },
  {
    id: 'technical_sow',
    title: 'Technical SOW',
    description: 'SOW being drafted',
    bgColor: 'bg-indigo-50',
  },
  {
    id: 'contracted',
    title: 'Contracted',
    description: 'Contract signed',
    bgColor: 'bg-green-50',
  },
  {
    id: 'discovery',
    title: 'Discovery',
    description: 'Discovery phase',
    bgColor: 'bg-purple-50',
  },
  {
    id: 'build',
    title: 'Build',
    description: 'Active development',
    bgColor: 'bg-yellow-50',
  },
  {
    id: 'testing',
    title: 'Testing',
    description: 'QA and testing',
    bgColor: 'bg-orange-50',
  },
  {
    id: 'hypercare',
    title: 'Hypercare',
    description: 'Post-launch support',
    bgColor: 'bg-teal-50',
  },
]

export function KanbanBoard({ deals, onDealMove, onDealClick }: KanbanBoardProps) {
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null)
  const [dragOverColumn, setDragOverColumn] = useState<DealStage | null>(null)

  function handleDragStart(dealId: string) {
    setDraggedDealId(dealId)
  }

  function handleDragEnd() {
    setDraggedDealId(null)
    setDragOverColumn(null)
  }

  function handleDragOver(e: React.DragEvent, columnId: DealStage) {
    e.preventDefault()
    setDragOverColumn(columnId)
  }

  function handleDragLeave() {
    setDragOverColumn(null)
  }

  function handleDrop(e: React.DragEvent, columnId: DealStage) {
    e.preventDefault()
    if (draggedDealId) {
      onDealMove(draggedDealId, columnId)
    }
    setDraggedDealId(null)
    setDragOverColumn(null)
  }

  function getDealsForColumn(columnId: DealStage): Deal[] {
    return deals.filter((deal) => deal.status === columnId)
  }

  return (
    <div className="flex h-full gap-4 overflow-x-auto pb-4">
      {columns.map((column) => {
        const columnDeals = getDealsForColumn(column.id)
        const isDropTarget = dragOverColumn === column.id

        return (
          <div
            key={column.id}
            className="flex w-80 flex-shrink-0 flex-col"
            onDragOver={(e) => handleDragOver(e, column.id)}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDrop(e, column.id)}
          >
            {/* Column Header */}
            <div className={`rounded-t-lg ${column.bgColor} border-b-2 border-gray-300 px-4 py-3`}>
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">{column.title}</h3>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-xs font-medium text-gray-700">
                  {columnDeals.length}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-600">{column.description}</p>
            </div>

            {/* Column Content */}
            <div
              className={`flex-1 overflow-y-auto rounded-b-lg ${column.bgColor} p-3 transition-colors ${
                isDropTarget ? 'ring-2 ring-indigo-500 ring-offset-2' : ''
              }`}
              style={{ minHeight: '200px' }}
            >
              <div className="space-y-3">
                {columnDeals.length === 0 ? (
                  <div className="flex h-32 items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-white/50">
                    <p className="text-sm text-gray-500">No deals</p>
                  </div>
                ) : (
                  columnDeals.map((deal) => (
                    <DealCard
                      key={deal.id}
                      deal={deal}
                      isDragging={draggedDealId === deal.id}
                      onDragStart={() => handleDragStart(deal.id)}
                      onDragEnd={handleDragEnd}
                      onClick={() => onDealClick(deal)}
                    />
                  ))
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
