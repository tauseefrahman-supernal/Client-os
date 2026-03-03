import { Search, X } from 'lucide-react'
import { FilterState, Deal } from '@/app/(dashboard)/pipeline/page'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'

interface DealFiltersProps {
  filters: FilterState
  onFiltersChange: (filters: FilterState) => void
  deals: Deal[]
}

export function DealFilters({ filters, onFiltersChange, deals }: DealFiltersProps) {
  // Get unique employees from deals
  const employees = Array.from(
    new Set(deals.map((d) => d.employee_name).filter(Boolean))
  ).sort()

  const hasActiveFilters =
    filters.employee || filters.confidence || filters.size || filters.search

  function clearFilters() {
    onFiltersChange({
      employee: null,
      confidence: null,
      size: null,
      search: '',
    })
  }

  return (
    <div className="flex items-center gap-4">
      {/* Search */}
      <div className="relative flex-1 max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <Input
          type="text"
          placeholder="Search clients or employees..."
          value={filters.search}
          onChange={(e) =>
            onFiltersChange({ ...filters, search: e.target.value })
          }
          className="pl-10"
        />
      </div>

      {/* Employee Filter */}
      <Select
        value={filters.employee || 'all'}
        onValueChange={(value) =>
          onFiltersChange({
            ...filters,
            employee: value === 'all' ? null : value,
          })
        }
      >
        <SelectTrigger className="w-[180px]">
          <SelectValue placeholder="All Employees" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Employees</SelectItem>
          {employees.map((employee) => (
            <SelectItem key={employee} value={employee as string}>
              {employee}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Confidence Filter */}
      <Select
        value={filters.confidence || 'all'}
        onValueChange={(value) =>
          onFiltersChange({
            ...filters,
            confidence: value === 'all' ? null : (value as 'high' | 'medium' | 'low'),
          })
        }
      >
        <SelectTrigger className="w-[180px]">
          <SelectValue placeholder="All Confidence" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Confidence</SelectItem>
          <SelectItem value="high">High (80%+)</SelectItem>
          <SelectItem value="medium">Medium (50-79%)</SelectItem>
          <SelectItem value="low">Low (&lt;50%)</SelectItem>
        </SelectContent>
      </Select>

      {/* Size Filter */}
      <Select
        value={filters.size || 'all'}
        onValueChange={(value) =>
          onFiltersChange({
            ...filters,
            size: value === 'all' ? null : (value as 'S' | 'M' | 'L'),
          })
        }
      >
        <SelectTrigger className="w-[140px]">
          <SelectValue placeholder="All Sizes" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Sizes</SelectItem>
          <SelectItem value="S">Small</SelectItem>
          <SelectItem value="M">Medium</SelectItem>
          <SelectItem value="L">Large</SelectItem>
        </SelectContent>
      </Select>

      {/* Clear Filters */}
      {hasActiveFilters && (
        <Button
          variant="ghost"
          size="sm"
          onClick={clearFilters}
          className="text-gray-600 hover:text-gray-900"
        >
          <X className="mr-1 h-4 w-4" />
          Clear
        </Button>
      )}
    </div>
  )
}
