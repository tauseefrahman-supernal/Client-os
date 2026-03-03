/**
 * Import Adam Hodson CPA from Master Scoping Docs
 *
 * This script imports the Adam Hodson CPA client and deal from the Master Scoping Docs spreadsheet
 * as a test case before importing all clients.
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

async function importAdamHodson() {
  console.log('\n📊 Supernal Client OS - Import Adam Hodson CPA')
  console.log('='.repeat(60))

  const filePath = resolve(process.cwd(), 'Master_ Scoping Docs copy.xlsx')

  // Parse Excel file
  console.log(`\n📂 Reading file: ${filePath}`)
  const parser = new ExcelParser(filePath)
  const sheets = parser.getSheetNames()
  console.log(`   Found ${sheets.length} sheets: ${sheets.join(', ')}`)

  // Parse "Scoping Pipeline" sheet
  const rawData = parser.parseSheet({ sheet: 'Scoping Pipeline' })
  console.log(`   Parsed ${rawData.length} rows from "Scoping Pipeline" sheet`)

  // Find Adam Hodson CPA row
  const adamRow = rawData.find((row: any) =>
    row['Client Name'] && row['Client Name'].toString().toLowerCase().includes('adam hodson')
  ) as MasterScopingRow | undefined

  if (!adamRow) {
    console.error('\n❌ Could not find Adam Hodson CPA in spreadsheet')
    process.exit(1)
  }

  console.log(`\n✅ Found Adam Hodson CPA:`)
  console.log(`   Client Name: ${adamRow['Client Name']}`)
  console.log(`   $ Value: ${adamRow['$ Value']}`)
  console.log(`   T-Shirt Size: ${adamRow['T-Shirt Size']}`)
  console.log(`   Scoping Status: ${adamRow['Scoping Status']}`)
  console.log(`   Project Status: ${adamRow['Project Status']}`)
  console.log(`   Employee: ${adamRow['Employee Name(s)']}`)
  console.log(`   Domain: ${adamRow['Domain']}`)
  console.log(`   Custom/Persona: ${adamRow['Custom/Persona']}`)
  console.log(`   Scoping Hours: ${adamRow['Scoping Hours']}`)
  console.log(`   Re-Scoping Hours: ${adamRow['Re-Scoping Hours']}`)
  console.log(`   Scoping Score: ${adamRow['Scoping Score']}`)

  // Parse value (remove $ and K/M suffixes, convert to number)
  let estimatedValue = 0
  if (adamRow['$ Value']) {
    const valueStr = adamRow['$ Value'].toString().replace(/[$,]/g, '')
    if (valueStr.toLowerCase().includes('k')) {
      estimatedValue = parseFloat(valueStr) * 1000
    } else if (valueStr.toLowerCase().includes('m')) {
      estimatedValue = parseFloat(valueStr) * 1000000
    } else {
      estimatedValue = parseFloat(valueStr) || 0
    }
  }

  console.log(`\n💰 Parsed estimated value: $${estimatedValue.toLocaleString()}`)

  // Connect to Supabase
  console.log(`\n🔗 Connecting to Supabase...`)
  const supabase = createAdminClient()

  // Check if client already exists
  const { data: existingClient } = await supabase
    .from('clients')
    .select('id, name')
    .eq('name', adamRow['Client Name'])
    .single()

  let clientId: string

  if (existingClient) {
    console.log(`\n   ℹ️  Client already exists: ${existingClient.name} (ID: ${existingClient.id})`)
    clientId = existingClient.id
  } else {
    // Create client
    console.log(`\n📝 Creating client: ${adamRow['Client Name']}`)
    const { data: newClient, error: clientError } = await supabase
      .from('clients')
      .insert({
        name: adamRow['Client Name'],
        domain: adamRow['Domain'] || null,
        primary_contact_name: null, // Not in spreadsheet
        primary_contact_email: null,
        website: null,
        notes: null,
      })
      .select()
      .single()

    if (clientError) {
      console.error('\n❌ Error creating client:', clientError)
      process.exit(1)
    }

    clientId = newClient.id
    console.log(`   ✅ Created client with ID: ${clientId}`)
  }

  // Create deal
  console.log(`\n📝 Creating deal for ${adamRow['Client Name']}`)

  // Map Project Status to deal_status enum values
  // Valid values: proposal, feasibility, technical_sow, contracted, discovery, build, testing, hypercare, maintenance, complete, churned, lost
  let dealStatus: string = 'proposal' // default
  const projectStatus = adamRow['Project Status']?.toLowerCase() || ''
  if (projectStatus.includes('rescoped') || projectStatus.includes('rescooped')) {
    dealStatus = 'build' // Rescoped = actively building
  } else if (projectStatus.includes('churn')) {
    dealStatus = 'churned'
  } else if (projectStatus.includes('sales') || projectStatus.includes('scoping')) {
    dealStatus = 'proposal'
  } else if (projectStatus.includes('expansion')) {
    dealStatus = 'build' // Client expansion = actively building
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
  const dealSize = adamRow['T-Shirt Size'] as 'S' | 'M' | 'L' | null

  // Map Custom/Persona to deal_type
  const dealType = adamRow['Custom/Persona']?.toLowerCase() === 'custom' ? 'custom' : 'persona'

  // Calculate total estimated hours (scoping + rescoping)
  const totalHours = (adamRow['Scoping Hours'] || 0) + (adamRow['Re-Scoping Hours'] || 0)

  const { data: newDeal, error: dealError } = await supabase
    .from('deals')
    .insert({
      client_id: clientId,
      employee_name: adamRow['Employee Name(s)'] || null,
      status: dealStatus,
      deal_type: dealType,
      deal_size: dealSize,
      contract_value: estimatedValue,
      confidence_score: adamRow['Scoping Score'] || null,
      start_date: null,
      target_completion: null,
    })
    .select()
    .single()

  if (dealError) {
    console.error('\n❌ Error creating deal:', dealError)
    process.exit(1)
  }

  console.log(`   ✅ Created deal with ID: ${newDeal.id}`)
  console.log(`      Status: ${newDeal.status}`)
  console.log(`      Employee: ${newDeal.employee_name}`)
  console.log(`      Value: $${newDeal.contract_value?.toLocaleString()}`)
  console.log(`      Confidence: ${newDeal.confidence_score || 'N/A'}%`)

  // Create initial scope version with hours
  if (totalHours > 0) {
    console.log(`\n📝 Creating scope version with ${totalHours} hours`)
    const { data: scopeVersion, error: scopeError } = await supabase
      .from('scope_versions')
      .insert({
        deal_id: newDeal.id,
        version_number: 1,
        status: 'approved',
        total_hours: totalHours,
        confidence_score: adamRow['Scoping Score'] || null,
        change_notes: `Initial scope. Scoping: ${adamRow['Scoping Hours'] || 0}h, Re-scoping: ${adamRow['Re-Scoping Hours'] || 0}h`,
        is_active: true,
      })
      .select()
      .single()

    if (scopeError) {
      console.error('   ⚠️  Warning: Could not create scope version:', scopeError)
    } else {
      console.log(`   ✅ Created scope version with ${scopeVersion.total_hours} hours`)
    }
  }

  // Summary
  console.log(`\n` + '='.repeat(60))
  console.log(`✅ Successfully imported Adam Hodson CPA!`)
  console.log(`   Client ID: ${clientId}`)
  console.log(`   Deal ID: ${newDeal.id}`)
  console.log(`\n🔗 View in app:`)
  console.log(`   http://localhost:3000/clients/${clientId}`)
  console.log('='.repeat(60))
}

// Run if executed directly
if (require.main === module) {
  importAdamHodson().catch((error) => {
    console.error('\n❌ Fatal error:', error)
    process.exit(1)
  })
}

export { importAdamHodson }
