/**
 * Excel Spreadsheet Parser
 * Parses .xlsx files and converts them to JSON
 */

import * as XLSX from 'xlsx'
import { readFileSync } from 'fs'

export interface ParsedRow {
  [key: string]: any
}

export interface ExcelParserOptions {
  sheet?: string | number
  skipRows?: number
  headers?: string[]
  headerRow?: number
}

export class ExcelParser {
  private workbook: XLSX.WorkBook

  constructor(filePath: string) {
    const buffer = readFileSync(filePath)
    this.workbook = XLSX.read(buffer, { type: 'buffer' })
  }

  getSheetNames(): string[] {
    return this.workbook.SheetNames
  }

  parseSheet(options: ExcelParserOptions = {}): ParsedRow[] {
    const { sheet = 0, skipRows = 0, headers, headerRow = 0 } = options

    const sheetName = typeof sheet === 'number' 
      ? this.workbook.SheetNames[sheet]
      : sheet

    if (!sheetName) {
      throw new Error(`Sheet not found: ${sheet}`)
    }

    const worksheet = this.workbook.Sheets[sheetName]
    const rawData: any[][] = XLSX.utils.sheet_to_json(worksheet, {
      header: 1,
      defval: null,
    })

    if (rawData.length === 0) return []

    const dataWithoutSkipped = rawData.slice(skipRows)
    let headerNames: string[]
    let dataRows: any[][]

    if (headers) {
      headerNames = headers
      dataRows = dataWithoutSkipped
    } else {
      const headerRowData = dataWithoutSkipped[headerRow]
      headerNames = headerRowData.map((h: any, i: number) =>
        h ? String(h).trim() : `Column_${i}`
      )
      dataRows = dataWithoutSkipped.slice(headerRow + 1)
    }

    const result: ParsedRow[] = []

    for (const row of dataRows) {
      if (row.every((cell: any) => cell === null || cell === '')) continue

      const rowObj: ParsedRow = {}
      for (let i = 0; i < headerNames.length; i++) {
        const headerName = headerNames[i]
        const value = row[i]
        
        if (value === null || value === undefined || value === '') {
          rowObj[headerName] = null
        } else if (typeof value === 'string') {
          rowObj[headerName] = value.trim()
        } else {
          rowObj[headerName] = value
        }
      }

      result.push(rowObj)
    }

    return result
  }

  preview(sheet: string | number = 0, rows: number = 5): ParsedRow[] {
    const data = this.parseSheet({ sheet })
    return data.slice(0, rows)
  }
}

export function parseExcel(filePath: string, options?: ExcelParserOptions): ParsedRow[] {
  const parser = new ExcelParser(filePath)
  return parser.parseSheet(options)
}
