'use client'

import Link from 'next/link'
import { useState } from 'react'
import { HealthBadge } from './health-badge'
import { HoursProgress } from './hours-progress'
import { ProjectTimeline } from './project-timeline'
import { ArrowUpDown } from 'lucide-react'

interface DeliveryProject {
  deal_id: string
  client_name: string
  client_short_name: string | null
  employee_name: string | null
  employee_role: string | null
  status: string
  pm_owner: string | null
  mason_owner: string | null
  scoped_hours: number
  hours_used: number
  hours_percent: number
  health_status: 'on_track' | 'watch' | 'at_risk'
  days_since_meeting: number | null
  last_meeting_date: string | null
  pending_creep_items: number
}

interface DeliveryTableProps {
  projects: DeliveryProject[]
}

type SortField = 'client_name' | 'health_status' | 'hours_percent' | 'days_since_meeting'
type SortDirection = 'asc' | 'desc'

const phaseLabels: Record<string, string> = {
  discovery: 'Discovery',
  build: 'Build',
  testing: 'Testing',
  hypercare: 'Hypercare',
}

export function DeliveryTable({ projects }: DeliveryTableProps) {
  const [sortField, setSortField] = useState<SortField>('health_status')
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc')
  const [phaseFilter, setPhaseFilter] = useState<string>('all')
  const [healthFilter, setHealthFilter] = useState<string>('all')

  // Sort projects
  const sortedProjects = [...projects].sort((a, b) => {
    let aVal: any = a[sortField]
    let bVal: any = b[sortField]

    // Special handling for health_status to sort by severity
    if (sortField === 'health_status') {
      const healthOrder = { at_risk: 3, watch: 2, on_track: 1 }
      aVal = healthOrder[a.health_status]
      bVal = healthOrder[b.health_status]
    }

    if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1
    if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1
    return 0
  })

  // Filter projects
  const filteredProjects = sortedProjects.filter((project) => {
    if (phaseFilter !== 'all' && project.status !== phaseFilter) return false
    if (healthFilter !== 'all' && project.health_status !== healthFilter) return false
    return true
  })

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDirection('asc')
    }
  }

  return (
    <div>
      {/* Filters */}
      <div className="mb-6 flex gap-4">
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">Phase</label>
          <select
            value={phaseFilter}
            onChange={(e) => setPhaseFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="all">All Phases</option>
            <option value="discovery">Discovery</option>
            <option value="build">Build</option>
            <option value="testing">Testing</option>
            <option value="hypercare">Hypercare</option>
          </select>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">Health Status</label>
          <select
            value={healthFilter}
            onChange={(e) => setHealthFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="all">All Status</option>
            <option value="on_track">On Track</option>
            <option value="watch">Watch</option>
            <option value="at_risk">At Risk</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th
                className="cursor-pointer px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 hover:bg-gray-100"
                onClick={() => handleSort('client_name')}
              >
                <div className="flex items-center gap-2">
                  Client
                  <ArrowUpDown className="h-4 w-4" />
                </div>
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                Employee
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                Timeline
              </th>
              <th
                className="cursor-pointer px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 hover:bg-gray-100"
                onClick={() => handleSort('hours_percent')}
              >
                <div className="flex items-center gap-2">
                  Progress
                  <ArrowUpDown className="h-4 w-4" />
                </div>
              </th>
              <th
                className="cursor-pointer px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 hover:bg-gray-100"
                onClick={() => handleSort('health_status')}
              >
                <div className="flex items-center gap-2">
                  Health
                  <ArrowUpDown className="h-4 w-4" />
                </div>
              </th>
              <th
                className="cursor-pointer px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 hover:bg-gray-100"
                onClick={() => handleSort('days_since_meeting')}
              >
                <div className="flex items-center gap-2">
                  Last Meeting
                  <ArrowUpDown className="h-4 w-4" />
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {filteredProjects.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                  No projects match the current filters
                </td>
              </tr>
            ) : (
              filteredProjects.map((project) => (
                <tr
                  key={project.deal_id}
                  className="cursor-pointer transition-colors hover:bg-gray-50"
                >
                  <td className="whitespace-nowrap px-6 py-4">
                    <div>
                      <Link
                        href={`/deals/${project.deal_id}`}
                        className="font-medium text-indigo-600 hover:text-indigo-900"
                      >
                        {project.client_name}
                      </Link>
                      {project.pending_creep_items > 0 && (
                        <span className="ml-2 inline-flex items-center rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-800">
                          {project.pending_creep_items} pending
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-900">
                    <div>
                      {project.employee_name && (
                        <div className="font-medium">{project.employee_name}</div>
                      )}
                      {project.pm_owner && (
                        <div className="text-xs text-gray-500">PM: {project.pm_owner}</div>
                      )}
                      {project.mason_owner && (
                        <div className="text-xs text-gray-500">Mason: {project.mason_owner}</div>
                      )}
                      {!project.employee_name && !project.pm_owner && !project.mason_owner && (
                        <span className="text-gray-400">Unassigned</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <ProjectTimeline
                      currentPhase={project.status as any}
                      hoursPercent={Math.round(project.hours_percent)}
                    />
                  </td>
                  <td className="px-6 py-4">
                    <div className="w-48">
                      <HoursProgress
                        hoursUsed={project.hours_used}
                        scopedHours={project.scoped_hours}
                      />
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4">
                    <HealthBadge status={project.health_status} />
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-900">
                    {project.days_since_meeting !== null
                      ? `${project.days_since_meeting} days ago`
                      : 'Never'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Results count */}
      <div className="mt-4 text-sm text-gray-600">
        Showing {filteredProjects.length} of {projects.length} projects
      </div>
    </div>
  )
}
