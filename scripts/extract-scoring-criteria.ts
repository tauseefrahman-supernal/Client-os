/**
 * Extract Scoring Criteria
 *
 * Reads all 20 scoring criteria from the Scoping Questions Appendix sheet
 */

import { resolve } from 'path'
import { ExcelParser } from '../src/lib/import/excel-parser'

interface ScoringCriterion {
  checkItem: string
  guidingQuestion: string
}

async function extractScoringCriteria() {
  console.log('\n📋 Extracting Scoring Criteria')
  console.log('='.repeat(60))

  const filePath = resolve(process.cwd(), 'Master_ Scoping Docs copy.xlsx')
  const parser = new ExcelParser(filePath)

  const data = parser.parseSheet({ sheet: 'Scoping Questions Appendix' })
  console.log(`\n✅ Found ${data.length} scoring criteria\n`)

  const criteria: ScoringCriterion[] = []

  data.forEach((row: any, i: number) => {
    const checkItem = row['Check Item']
    const guidingQuestion = row['Guiding Question']

    if (checkItem && guidingQuestion) {
      criteria.push({ checkItem, guidingQuestion })
      console.log(`${i + 1}. ${checkItem}`)
      console.log(`   Q: ${guidingQuestion}`)
      console.log()
    }
  })

  console.log('='.repeat(60))
  console.log(`\n✅ Total criteria: ${criteria.length}`)

  return criteria
}

// Run if executed directly
if (require.main === module) {
  extractScoringCriteria().catch((error) => {
    console.error('\n❌ Fatal error:', error)
    process.exit(1)
  })
}

export { extractScoringCriteria }
