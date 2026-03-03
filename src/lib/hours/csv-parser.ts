/**
 * Hours CSV Parser
 * Parses SuperOps-style hours CSV files
 */

export interface HoursCSVRow {
  date: string
  hours: number
  description: string
  userName?: string
  billable?: boolean
  project?: string
  [key: string]: any
}

export interface ParsedHoursData {
  rows: HoursCSVRow[]
  totalHours: number
  dateRange: { start: string; end: string }
}

/**
 * Parse CSV text into hours entries
 */
export function parseHoursCSV(csvText: string, columnMapping?: Record<string, string>): ParsedHoursData {
  const lines = csvText.trim().split('\n')
  
  if (lines.length < 2) {
    throw new Error('CSV must have at least a header row and one data row')
  }

  // Parse header
  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''))
  
  // Default column mapping (customize based on actual CSV format)
  const mapping = columnMapping || {
    date: 'Date',
    hours: 'Hours',
    description: 'Description',
    userName: 'User',
    billable: 'Billable',
    project: 'Project',
  }

  const rows: HoursCSVRow[] = []
  let totalHours = 0
  let minDate: Date | null = null
  let maxDate: Date | null = null

  // Parse data rows
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue

    const values = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''))
    const row: HoursCSVRow = {
      date: '',
      hours: 0,
      description: '',
    }

    // Map columns
    for (const [field, columnName] of Object.entries(mapping)) {
      const columnIndex = headers.indexOf(columnName)
      if (columnIndex >= 0 && columnIndex < values.length) {
        const value = values[columnIndex]
        
        if (field === 'hours') {
          row[field] = parseFloat(value) || 0
        } else if (field === 'billable') {
          row[field] = value.toLowerCase() === 'yes' || value.toLowerCase() === 'true'
        } else {
          row[field] = value
        }
      }
    }

    if (!row.date || row.hours === 0) {
      continue // Skip invalid rows
    }

    rows.push(row)
    totalHours += row.hours

    // Track date range
    const date = new Date(row.date)
    if (!minDate || date < minDate) minDate = date
    if (!maxDate || date > maxDate) maxDate = date
  }

  return {
    rows,
    totalHours,
    dateRange: {
      start: minDate?.toISOString().split('T')[0] || '',
      end: maxDate?.toISOString().split('T')[0] || '',
    },
  }
}

/**
 * Validate hours CSV format
 */
export function validateHoursCSV(csvText: string): { valid: boolean; errors: string[] } {
  const errors: string[] = []

  try {
    const lines = csvText.trim().split('\n')
    
    if (lines.length < 2) {
      errors.push('CSV must have at least a header row and one data row')
    }

    const headers = lines[0].split(',').map(h => h.trim())
    
    // Check for required columns (flexible matching)
    const hasDateColumn = headers.some(h => 
      h.toLowerCase().includes('date')
    )
    const hasHoursColumn = headers.some(h => 
      h.toLowerCase().includes('hour') || h.toLowerCase().includes('time')
    )

    if (!hasDateColumn) {
      errors.push('CSV must have a Date column')
    }
    if (!hasHoursColumn) {
      errors.push('CSV must have a Hours/Time column')
    }

    // Try parsing
    if (errors.length === 0) {
      const parsed = parseHoursCSV(csvText)
      if (parsed.rows.length === 0) {
        errors.push('No valid data rows found')
      }
    }
  } catch (error: any) {
    errors.push(`Parse error: ${error.message}`)
  }

  return {
    valid: errors.length === 0,
    errors,
  }
}
