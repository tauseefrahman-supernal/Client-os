/**
 * Inspect Scoring Rubric Tabs
 *
 * Reads the Master Scoping Docs spreadsheet and extracts the scoring criteria
 * from the "scoping question appendix tan" and "scope evaluation tab" sheets.
 */

import { resolve } from 'path'
import { ExcelParser } from '../src/lib/import/excel-parser'

async function inspectScoringRubric() {
  console.log('\n📋 Inspecting Scoring Rubric')
  console.log('='.repeat(60))

  const filePath = resolve(process.cwd(), 'Master_ Scoping Docs copy.xlsx')
  console.log(`\n📂 Reading file: ${filePath}`)

  const parser = new ExcelParser(filePath)
  const sheets = parser.getSheetNames()

  console.log(`\n📊 Found ${sheets.length} sheets:`)
  sheets.forEach((sheet, i) => {
    console.log(`   ${i + 1}. "${sheet}"`)
  })

  // Look for scoring-related sheets
  const scoringSheets = sheets.filter(s =>
    s.toLowerCase().includes('scoping') ||
    s.toLowerCase().includes('evaluation') ||
    s.toLowerCase().includes('appendix') ||
    s.toLowerCase().includes('tan')
  )

  console.log(`\n🎯 Scoring-related sheets:`)
  scoringSheets.forEach(sheet => console.log(`   - "${sheet}"`))

  // Parse each scoring sheet
  for (const sheet of scoringSheets) {
    console.log(`\n📄 Parsing sheet: "${sheet}"`)
    console.log('-'.repeat(60))

    const data = parser.parseSheet({ sheet })
    console.log(`   Found ${data.length} rows`)

    if (data.length > 0) {
      console.log(`\n   Column headers:`)
      Object.keys(data[0]).forEach(col => {
        console.log(`     - ${col}`)
      })

      // Show first few rows
      console.log(`\n   First 3 rows:`)
      data.slice(0, 3).forEach((row, i) => {
        console.log(`\n   Row ${i + 1}:`)
        Object.entries(row).forEach(([key, value]) => {
          if (value) {
            console.log(`     ${key}: ${value}`)
          }
        })
      })
    }
  }

  console.log('\n' + '='.repeat(60))
}

// Run if executed directly
if (require.main === module) {
  inspectScoringRubric().catch((error) => {
    console.error('\n❌ Fatal error:', error)
    process.exit(1)
  })
}

export { inspectScoringRubric }
