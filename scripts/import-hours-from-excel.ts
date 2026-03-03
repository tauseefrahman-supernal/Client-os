import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'
import * as XLSX from 'xlsx'

dotenv.config({ path: path.join(process.cwd(), '.env.local') })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

interface HoursRow {
  client_name: string
  date: string
  hours: number
  module_name?: string
  description?: string
  worker_name?: string
}

async function importHoursFromExcel(filePath: string) {
  console.log('📊 Importing Hours from Excel...\n')

  // Step 1: Read Excel file
  console.log(`Reading file: ${filePath}`)
  const workbook = XLSX.readFile(filePath)
  const sheetName = workbook.SheetNames[0]
  const worksheet = workbook.Sheets[sheetName]
  const data: HoursRow[] = XLSX.utils.sheet_to_json(worksheet)

  console.log(`Found ${data.length} rows\n`)

  // Step 2: Delete existing hours entries
  console.log('Deleting existing hours entries...')
  const { error: deleteError } = await supabase
    .from('hours_entries')
    .delete()
    .neq('id', '00000000-0000-0000-0000-000000000000') // Delete all

  if (deleteError) {
    console.error('Error deleting existing hours:', deleteError)
    return
  }
  console.log('✓ Existing hours cleared\n')

  // Step 3: Get all active deals with their clients and modules
  const { data: deals } = await supabase
    .from('deals')
    .select(`
      id,
      client_id,
      status,
      clients (name),
      scope_versions!inner (
        id,
        status,
        modules (
          id,
          name
        )
      )
    `)
    .in('status', ['discovery', 'build', 'testing', 'hypercare'])

  if (!deals || deals.length === 0) {
    console.error('No active deals found')
    return
  }

  // Create lookup maps
  const dealsByClient = new Map<string, any>()
  const modulesByDeal = new Map<string, Map<string, string>>()

  deals.forEach((deal: any) => {
    const clientName = deal.clients?.name?.toLowerCase()
    if (clientName) {
      dealsByClient.set(clientName, deal)

      // Map modules for this deal
      const scopes = deal.scope_versions || []
      const publishedScope = scopes.find((s: any) => s.status === 'published') || scopes[0]

      if (publishedScope && publishedScope.modules) {
        const moduleMap = new Map<string, string>()
        publishedScope.modules.forEach((m: any) => {
          moduleMap.set(m.name.toLowerCase(), m.id)
        })
        modulesByDeal.set(deal.id, moduleMap)
      }
    }
  })

  console.log(`Loaded ${dealsByClient.size} active clients`)
  console.log(`Clients: ${Array.from(dealsByClient.keys()).join(', ')}\n`)

  // Step 4: Import hours entries
  let imported = 0
  let skipped = 0
  const errors: string[] = []

  for (const row of data) {
    // Validate required fields
    if (!row.client_name || !row.date || !row.hours) {
      errors.push(`Row ${imported + skipped + 1}: Missing required fields (client_name, date, hours)`)
      skipped++
      continue
    }

    // Find matching deal
    const clientKey = row.client_name.toLowerCase()
    const deal = dealsByClient.get(clientKey)

    if (!deal) {
      errors.push(`Row ${imported + skipped + 1}: Client "${row.client_name}" not found in active deals`)
      skipped++
      continue
    }

    // Find matching module (optional)
    let moduleId = null
    if (row.module_name) {
      const moduleMap = modulesByDeal.get(deal.id)
      if (moduleMap) {
        moduleId = moduleMap.get(row.module_name.toLowerCase()) || null
      }
    }

    // Insert hours entry
    const { error: insertError } = await supabase
      .from('hours_entries')
      .insert({
        deal_id: deal.id,
        module_id: moduleId,
        date: row.date,
        hours: row.hours,
        description: row.description || `Work on ${row.client_name}`,
        worker_name: row.worker_name || 'Mason',
      })

    if (insertError) {
      errors.push(`Row ${imported + skipped + 1}: ${insertError.message}`)
      skipped++
    } else {
      imported++
    }
  }

  // Step 5: Summary
  console.log('\n═══════════════════════════════════════════════════════════')
  console.log('IMPORT SUMMARY')
  console.log('═══════════════════════════════════════════════════════════\n')
  console.log(`✓ Imported: ${imported} hours entries`)
  console.log(`✗ Skipped: ${skipped} rows`)

  if (errors.length > 0) {
    console.log('\nErrors:')
    errors.forEach(err => console.log(`  - ${err}`))
  }

  // Step 6: Show results by client
  console.log('\n\nHOURS BY CLIENT:')
  console.log('─────────────────────────────────────────────────────────\n')

  const { data: summary } = await supabase
    .from('v_delivery_health')
    .select('*')
    .order('client_name')

  summary?.forEach((project: any) => {
    console.log(`${project.client_name}:`)
    console.log(`  ${project.hours_used}/${project.scoped_hours} hours (${Math.round(project.hours_percent)}%)`)
    console.log(`  Health: ${project.health_status}`)
    console.log()
  })

  console.log('\n✅ Import complete! Refresh the delivery dashboard.')
}

// Usage
const args = process.argv.slice(2)
if (args.length === 0) {
  console.log('Usage: npx tsx scripts/import-hours-from-excel.ts <path-to-excel-file>')
  console.log('\nExample: npx tsx scripts/import-hours-from-excel.ts ~/Downloads/hours.xlsx')
  console.log('\nRequired columns: client_name, date, hours')
  console.log('Optional columns: module_name, description, worker_name')
  process.exit(1)
}

const excelPath = args[0]
importHoursFromExcel(excelPath).catch(console.error)
