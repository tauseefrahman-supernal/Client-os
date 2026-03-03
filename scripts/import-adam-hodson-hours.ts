/**
 * Import SuperOps Hours for Adam Hodson CPA
 *
 * Parses SuperOps CSV export and imports hours entries for Adam Hodson CPA
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { readFileSync } from 'fs'
import { parse } from 'csv-parse/sync'
import { createAdminClient } from '../src/lib/supabase/admin'

// Load environment variables
config({ path: resolve(process.cwd(), '.env.local') })

interface SuperOpsRow {
  'Work Date': string
  'Category': string
  'Agent Name': string
  'Client': string
  'Project Name': string
  'Subtask Name': string
  'Subtask': string
  'Type': string
  'Quantity Type': string
  'Quantity': string | number
  'Unit Price': string | number
  'Unit Cost': string | number
  'Agent Total Amount': string | number
  'Client Total Amount': string | number
  'Added By': string
  'Created Date': string
  'Notes': string
}

async function importAdamHodsonHours() {
  console.log('\n⏱️  Supernal Client OS - Import SuperOps Hours')
  console.log('='.repeat(60))

  const csvPath = resolve(process.cwd(), 'Adam Hodson CPA Nov to Dec - Combined-Data-11-2025.csv')
  console.log(`\n📂 Reading CSV: ${csvPath}`)

  // Read and parse CSV
  const fileContent = readFileSync(csvPath, 'utf-8')
  const records: SuperOpsRow[] = parse(fileContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  })

  console.log(`   Found ${records.length} hours entries`)

  // Get Adam Hodson CPA client and deal
  const supabase = createAdminClient()

  const { data: adamClient, error: clientError } = await supabase
    .from('clients')
    .select('id, name')
    .eq('name', 'Adam Hodson CPA')
    .single()

  if (clientError || !adamClient) {
    console.error('\n❌ Could not find Adam Hodson CPA client')
    console.error('   Make sure to run import-adam-hodson.ts first!')
    process.exit(1)
  }

  const { data: adamDeal, error: dealError } = await supabase
    .from('deals')
    .select('id, status')
    .eq('client_id', adamClient.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  if (dealError || !adamDeal) {
    console.error('\n❌ Could not find deal for Adam Hodson CPA')
    process.exit(1)
  }

  console.log(`\n✅ Found client: ${adamClient.name} (ID: ${adamClient.id})`)
  console.log(`   Deal ID: ${adamDeal.id}`)
  console.log(`   Deal Status: ${adamDeal.status}`)

  // Parse and import hours
  let imported = 0
  let skipped = 0
  let errors = 0

  console.log(`\n⏱️  Importing hours entries...`)

  for (const record of records) {
    try {
      // Parse date - already in YYYY-MM-DD format in the CSV
      const workDate = record['Work Date']

      // Parse hours (Quantity)
      const hours = typeof record['Quantity'] === 'number'
        ? record['Quantity']
        : parseFloat(record['Quantity'].toString())

      if (isNaN(hours) || hours <= 0) {
        console.log(`   ⏭️  Skipped (invalid hours): ${record['Work Date']} - ${hours}h`)
        skipped++
        continue
      }

      // Check for duplicates (same date + hours + description)
      const { data: existing } = await (supabase as any)
        .from('hours_entries')
        .select('id')
        .eq('deal_id', adamDeal.id)
        .eq('date', workDate)
        .eq('hours', hours)
        .eq('description', record['Notes'] || '')
        .single()

      if (existing) {
        skipped++
        continue
      }

      // Insert hours entry
      const { error: insertError } = await (supabase as any)
        .from('hours_entries')
        .insert({
          deal_id: adamDeal.id,
          date: workDate,
          hours,
          description: record['Notes'] || '',
          worker_name: record['Agent Name'] || null,
          billable: record['Category'] === 'Regular Usage', // Assume regular usage is billable
        })

      if (insertError) {
        throw insertError
      }

      imported++
      if (imported % 10 === 0) {
        console.log(`   ✅ Imported ${imported} entries...`)
      }
    } catch (error: any) {
      errors++
      console.error(`   ❌ Error importing ${record['Work Date']}: ${error.message}`)
    }
  }

  // Summary
  console.log(`\n` + '='.repeat(60))
  console.log(`✅ Import Complete!`)
  console.log(`\n📊 Results:`)
  console.log(`   Total entries in CSV: ${records.length}`)
  console.log(`   Successfully imported: ${imported}`)
  console.log(`   Skipped (duplicates/invalid): ${skipped}`)
  console.log(`   Errors: ${errors}`)

  // Calculate totals
  const { data: hoursTotals } = await (supabase as any)
    .from('hours_entries')
    .select('hours')
    .eq('deal_id', adamDeal.id)

  const totalHours = hoursTotals?.reduce((sum: number, entry: any) => sum + entry.hours, 0) || 0

  console.log(`\n📈 Adam Hodson CPA Total Hours:`)
  console.log(`   ${totalHours.toFixed(1)} hours logged`)

  console.log(`\n🔗 View in app:`)
  console.log(`   http://localhost:3000/clients/${adamClient.id}`)
  console.log(`   (Click the "Delivery" tab to see the hours burndown chart)`)
  console.log('='.repeat(60))
}

// Run if executed directly
if (require.main === module) {
  importAdamHodsonHours().catch((error) => {
    console.error('\n❌ Fatal error:', error)
    process.exit(1)
  })
}

export { importAdamHodsonHours }
