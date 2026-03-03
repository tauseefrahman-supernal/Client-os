/**
 * Import Clients and Deals from Master Scoping Spreadsheet
 */

import { ExcelParser } from '../src/lib/import/excel-parser'
import { createAdminClient } from '../src/lib/supabase/admin'
import { readFileSync } from 'fs'
import { resolve } from 'path'

interface ClientImportRow {
  clientName: string
  industry?: string
  website?: string
  contactName?: string
  contactEmail?: string
  contactPhone?: string
  employee?: string
  dealStatus: string
  dealPhase?: string
  dealType?: string
  dealSize?: string
  estimatedValue?: number
  estimatedHours?: number
  confidence?: number
  startDate?: string
  expectedCloseDate?: string
  notes?: string
}

interface ImportConfig {
  filePath: string
  sheet?: string | number
  columnMapping: Record<string, string>
  testClientsOnly?: string[]
  dryRun?: boolean
}

async function importClients(config: ImportConfig) {
  console.log('\n📊 Supernal Client OS - Data Import')
  console.log('='.repeat(60))

  const { filePath, sheet = 0, columnMapping, testClientsOnly, dryRun = false } = config

  if (dryRun) {
    console.log('🔍 DRY RUN MODE - No data will be written to database')
  }

  // Parse Excel file
  console.log(`\n📂 Reading file: ${filePath}`)
  const parser = new ExcelParser(filePath)
  const sheets = parser.getSheetNames()
  console.log(`   Found ${sheets.length} sheets: ${sheets.join(', ')}`)

  const rawData = parser.parseSheet({ sheet })
  console.log(`   Parsed ${rawData.length} rows`)

  // Map columns
  console.log(`\n🗺️  Mapping columns...`)
  const mappedData: ClientImportRow[] = []

  for (const row of rawData) {
    const mapped: any = {}
    
    for (const [targetField, sourceColumn] of Object.entries(columnMapping)) {
      mapped[targetField] = row[sourceColumn]
    }

    // Filter test clients if specified
    if (testClientsOnly && testClientsOnly.length > 0) {
      if (!testClientsOnly.includes(mapped.clientName)) {
        continue
      }
    }

    mappedData.push(mapped)
  }

  console.log(`   Mapped ${mappedData.length} rows`)

  if (mappedData.length === 0) {
    console.log('\n⚠️  No data to import!')
    return
  }

  // Preview data
  console.log(`\n👀 Preview (first 3 rows):`)
  mappedData.slice(0, 3).forEach((row, i) => {
    console.log(`\n   Row ${i + 1}:`)
    console.log(`      Client: ${row.clientName}`)
    console.log(`      Employee: ${row.employee}`)
    console.log(`      Status: ${row.dealStatus}`)
    console.log(`      Value: $${row.estimatedValue || 0}`)
  })

  if (dryRun) {
    console.log(`\n✅ Dry run complete - would import ${mappedData.length} clients/deals`)
    return
  }

  // Connect to Supabase
  console.log(`\n🔗 Connecting to Supabase...`)
  const supabase = createAdminClient()

  let clientsCreated = 0
  let dealsCreated = 0
  const errors: string[] = []

  for (const row of mappedData) {
    try {
      // Check if client exists
      const { data: existingClient } = await supabase
        .from('clients')
        .select('id')
        .eq('name', row.clientName)
        .single()

      let clientId: string

      if (existingClient) {
        clientId = existingClient.id
        console.log(`   ℹ️  Client exists: ${row.clientName}`)
      } else {
        // Create client
        const { data: newClient, error: clientError } = await supabase
          .from('clients')
          .insert({
            name: row.clientName,
            industry: row.industry,
            website: row.website,
            primary_contact_name: row.contactName,
            primary_contact_email: row.contactEmail,
            primary_contact_phone: row.contactPhone,
          })
          .select()
          .single()

        if (clientError) {
          throw clientError
        }

        clientId = newClient.id
        clientsCreated++
        console.log(`   ✅ Created client: ${row.clientName}`)
      }

      // Create deal
      const { error: dealError } = await supabase
        .from('deals')
        .insert({
          client_id: clientId,
          employee_name: row.employee,
          status: row.dealStatus,
          phase: row.dealPhase,
          deal_type: row.dealType,
          deal_size: row.dealSize,
          estimated_value: row.estimatedValue,
          estimated_hours: row.estimatedHours,
          confidence_score: row.confidence,
          started_at: row.startDate,
          expected_close_date: row.expectedCloseDate,
          notes: row.notes,
        })

      if (dealError) {
        throw dealError
      }

      dealsCreated++
      console.log(`   ✅ Created deal for: ${row.clientName}`)

    } catch (error: any) {
      const errorMsg = `Failed to import ${row.clientName}: ${error.message}`
      console.error(`   ❌ ${errorMsg}`)
      errors.push(errorMsg)
    }
  }

  // Summary
  console.log(`\n` + '='.repeat(60))
  console.log(`📈 Import Summary:`)
  console.log(`   Clients created: ${clientsCreated}`)
  console.log(`   Deals created: ${dealsCreated}`)
  console.log(`   Errors: ${errors.length}`)

  if (errors.length > 0) {
    console.log(`\n⚠️  Errors:`)
    errors.forEach(e => console.log(`   - ${e}`))
  }

  console.log(`\n✅ Import complete!`)
  console.log('='.repeat(60))
}

// CLI interface
if (require.main === module) {
  const args = process.argv.slice(2)

  if (args.length === 0) {
    console.log(`
Usage: npx tsx scripts/import-clients.ts <path-to-excel>

Options:
  --dry-run              Preview import without writing to database
  --test-clients=W23,VHC Import only specified clients (comma-separated)

Examples:
  npx tsx scripts/import-clients.ts data/master-scoping.xlsx --dry-run
  npx tsx scripts/import-clients.ts data/master-scoping.xlsx --test-clients=W23,VHC

Note: You'll need to customize the columnMapping below to match your spreadsheet!
    `)
    process.exit(1)
  }

  const filePath = args[0]
  const dryRun = args.includes('--dry-run')
  const testClientsArg = args.find(arg => arg.startsWith('--test-clients='))
  const testClients = testClientsArg
    ? testClientsArg.split('=')[1].split(',').map(c => c.trim())
    : undefined

  // TODO: Customize this mapping based on your actual spreadsheet columns!
  const columnMapping = {
    clientName: 'Client Name',
    employee: 'Employee',
    dealStatus: 'Status',
    dealPhase: 'Phase',
    estimatedValue: 'Value',
    estimatedHours: 'Hours',
    confidence: 'Confidence',
    industry: 'Industry',
    website: 'Website',
    contactName: 'Contact',
    contactEmail: 'Email',
  }

  importClients({
    filePath: resolve(process.cwd(), filePath),
    columnMapping,
    testClientsOnly: testClients,
    dryRun,
  }).catch((error) => {
    console.error('\n❌ Fatal error:', error)
    process.exit(1)
  })
}

export { importClients }
