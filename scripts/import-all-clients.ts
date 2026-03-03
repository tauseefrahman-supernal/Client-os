/**
 * Import All Clients from Master Scoping Docs
 *
 * Imports all clients and deals from the Master Scoping Docs spreadsheet
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { ExcelParser } from '../src/lib/import/excel-parser'
import { createAdminClient } from '../src/lib/supabase/admin'

// Load environment variables from .env.local
config({ path: resolve(process.cwd(), '.env.local') })

interface MasterScopingRow {
  'Client Name': string
  '$ Value': string | number
  'T-Shirt Size': string
  'Scoping Status': string
  'Project Status': string
  'Employee Name(s)': string
  'Domain': string
  'Custom/Persona': string
  'Scoping Hours': number
  'Re-Scoping Hours': number
  'Scoping Score': number
}

async function importAllClients() {
  console.log('\n📊 Supernal Client OS - Import All Clients')
  console.log('='.repeat(60))

  const filePath = resolve(process.cwd(), 'Master_ Scoping Docs copy.xlsx')

  // Parse Excel file
  console.log(`\n📂 Reading file: ${filePath}`)
  const parser = new ExcelParser(filePath)
  const rawData = parser.parseSheet({ sheet: 'Scoping Pipeline' })

  // Filter out rows without client names
  const clientRows = rawData.filter((row: any) =>
    row['Client Name'] && row['Client Name'].toString().trim().length > 0
  ) as MasterScopingRow[]

  console.log(`   Found ${clientRows.length} clients in spreadsheet`)

  // Connect to Supabase
  const supabase = createAdminClient()

  let imported = 0
  let updated = 0
  let skipped = 0
  let errors = 0

  console.log(`\n📝 Importing clients and deals...\n`)

  for (const row of clientRows) {
    try {
      const clientName = row['Client Name'].toString().trim()

      // Parse value (remove $ and K/M suffixes, convert to number)
      let estimatedValue = 0
      if (row['$ Value']) {
        const valueStr = row['$ Value'].toString().replace(/[$,]/g, '')
        if (valueStr.toLowerCase().includes('k')) {
          estimatedValue = parseFloat(valueStr) * 1000
        } else if (valueStr.toLowerCase().includes('m')) {
          estimatedValue = parseFloat(valueStr) * 1000000
        } else {
          estimatedValue = parseFloat(valueStr) || 0
        }
      }

      // Check if client already exists
      const { data: existingClient } = await supabase
        .from('clients')
        .select('id, name')
        .eq('name', clientName)
        .single()

      let clientId: string

      if (existingClient) {
        clientId = existingClient.id
        console.log(`   ↻ ${clientName} (already exists)`)
        skipped++
      } else {
        // Create client
        const { data: newClient, error: clientError } = await supabase
          .from('clients')
          .insert({
            name: clientName,
            domain: row['Domain'] || null,
            primary_contact_name: null,
            primary_contact_email: null,
            website: null,
            notes: null,
          })
          .select()
          .single()

        if (clientError) {
          throw clientError
        }

        clientId = newClient.id
        console.log(`   ✅ ${clientName}`)
        imported++
      }

      // Map Project Status to deal_status enum values
      let dealStatus: string = 'proposal'
      const projectStatus = row['Project Status']?.toLowerCase() || ''
      if (projectStatus.includes('rescoped') || projectStatus.includes('rescooped')) {
        dealStatus = 'build'
      } else if (projectStatus.includes('churn')) {
        dealStatus = 'churned'
      } else if (projectStatus.includes('sales') || projectStatus.includes('scoping')) {
        dealStatus = 'proposal'
      } else if (projectStatus.includes('expansion')) {
        dealStatus = 'build'
      } else if (projectStatus.includes('contracted')) {
        dealStatus = 'contracted'
      } else if (projectStatus.includes('discovery')) {
        dealStatus = 'discovery'
      } else if (projectStatus.includes('testing')) {
        dealStatus = 'testing'
      } else if (projectStatus.includes('hypercare')) {
        dealStatus = 'hypercare'
      }

      // Map T-Shirt Size to deal_size enum (S/M/L)
      const dealSize = row['T-Shirt Size'] as 'S' | 'M' | 'L' | null

      // Map Custom/Persona to deal_type
      const dealType = row['Custom/Persona']?.toLowerCase() === 'custom' ? 'custom' : 'persona'

      // Calculate total estimated hours (scoping + rescoping)
      const totalHours = (row['Scoping Hours'] || 0) + (row['Re-Scoping Hours'] || 0)

      // Parse confidence score (extract numeric part if it contains text)
      let confidenceScore: number | null = null
      if (row['Scoping Score']) {
        const scoreStr = row['Scoping Score'].toString()
        const match = scoreStr.match(/(\d+)/)
        if (match) {
          confidenceScore = parseInt(match[1])
        }
      }

      // Create deal
      const { data: newDeal, error: dealError } = await supabase
        .from('deals')
        .insert({
          client_id: clientId,
          employee_name: row['Employee Name(s)'] || null,
          status: dealStatus,
          deal_type: dealType,
          deal_size: dealSize,
          contract_value: estimatedValue,
          confidence_score: confidenceScore,
          start_date: null,
          target_completion: null,
        })
        .select()
        .single()

      if (dealError) {
        // If deal already exists, skip it
        if (dealError.code === '23505') {
          // Duplicate key error
          continue
        }
        throw dealError
      }

      // Create initial scope version with hours if applicable
      if (totalHours > 0) {
        await supabase
          .from('scope_versions')
          .insert({
            deal_id: newDeal.id,
            version_number: 1,
            status: 'approved',
            total_hours: totalHours,
            confidence_score: confidenceScore,
            change_notes: `Initial scope. Scoping: ${row['Scoping Hours'] || 0}h, Re-scoping: ${row['Re-Scoping Hours'] || 0}h`,
            is_active: true,
          })
      }
    } catch (error: any) {
      errors++
      console.error(`   ❌ Error importing ${row['Client Name']}: ${error.message}`)
    }
  }

  // Summary
  console.log(`\n` + '='.repeat(60))
  console.log(`✅ Import Complete!`)
  console.log(`\n📊 Results:`)
  console.log(`   Total rows processed: ${clientRows.length}`)
  console.log(`   New clients created: ${imported}`)
  console.log(`   Existing clients skipped: ${skipped}`)
  console.log(`   Errors: ${errors}`)
  console.log('='.repeat(60))
}

// Run if executed directly
if (require.main === module) {
  importAllClients().catch((error) => {
    console.error('\n❌ Fatal error:', error)
    process.exit(1)
  })
}

export { importAllClients }
