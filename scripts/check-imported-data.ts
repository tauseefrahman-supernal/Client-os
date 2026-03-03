/**
 * Check Imported Data
 *
 * Shows summary of all imported data in the database
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { createAdminClient } from '../src/lib/supabase/admin'

config({ path: resolve(process.cwd(), '.env.local') })

async function checkImportedData() {
  console.log('\n📊 Supernal Client OS - Data Summary')
  console.log('='.repeat(60))

  const supabase = createAdminClient()

  // Get clients count
  const { data: clients, count: clientsCount } = await supabase
    .from('clients')
    .select('*', { count: 'exact' })

  console.log(`\n✅ Clients: ${clientsCount}`)
  if (clients && clients.length > 0) {
    console.log(`   Latest 10:`)
    clients.slice(0, 10).forEach(c => {
      console.log(`   - ${c.name}`)
    })
  }

  // Get deals count
  const { data: deals, count: dealsCount } = await supabase
    .from('deals')
    .select('*, clients!inner(name)', { count: 'exact' })
    .order('created_at', { ascending: false })

  console.log(`\n📋 Deals: ${dealsCount}`)
  if (deals && deals.length > 0) {
    console.log(`   Latest 10:`)
    deals.slice(0, 10).forEach((d: any) => {
      console.log(`   - ${d.clients?.name}: ${d.status} ($${d.contract_value?.toLocaleString() || '0'})`)
    })
  }

  // Get transcripts count and breakdown by client
  const { data: transcripts, count: transcriptsCount } = await supabase
    .from('transcripts')
    .select(`
      id,
      title,
      meeting_date,
      deals!inner(
        client_id,
        clients!inner(name)
      )
    `, { count: 'exact' })
    .order('meeting_date', { ascending: false })

  console.log(`\n🎥 Transcripts: ${transcriptsCount}`)

  if (transcripts && transcripts.length > 0) {
    // Group by client
    const byClient = new Map<string, number>()
    transcripts.forEach((t: any) => {
      const clientName = t.deals?.clients?.name
      if (clientName) {
        byClient.set(clientName, (byClient.get(clientName) || 0) + 1)
      }
    })

    console.log(`\n   Transcripts by client:`)
    const sorted = Array.from(byClient.entries()).sort((a, b) => b[1] - a[1])
    sorted.forEach(([name, count]) => {
      console.log(`   - ${name}: ${count}`)
    })

    console.log(`\n   Latest 5 transcripts:`)
    transcripts.slice(0, 5).forEach((t: any) => {
      const clientName = t.deals?.clients?.name || 'Unknown'
      const date = new Date(t.meeting_date).toLocaleDateString()
      console.log(`   - [${date}] ${clientName}: ${t.title}`)
    })
  }

  // Get hours entries
  const { data: hours, count: hoursCount } = await supabase
    .from('hours_entries')
    .select('*, deals!inner(clients!inner(name))', { count: 'exact' })

  console.log(`\n⏱️  Hours Entries: ${hoursCount}`)

  if (hours && hours.length > 0) {
    const totalHours = hours.reduce((sum, h) => sum + (h.hours || 0), 0)
    console.log(`   Total hours logged: ${totalHours.toFixed(1)}`)

    // Group by client
    const hoursByClient = new Map<string, number>()
    hours.forEach((h: any) => {
      const clientName = h.deals?.clients?.name
      if (clientName) {
        hoursByClient.set(clientName, (hoursByClient.get(clientName) || 0) + h.hours)
      }
    })

    console.log(`\n   Hours by client:`)
    Array.from(hoursByClient.entries())
      .sort((a, b) => b[1] - a[1])
      .forEach(([name, hours]) => {
        console.log(`   - ${name}: ${hours.toFixed(1)}h`)
      })
  }

  // Get scope versions
  const { count: scopeVersionsCount } = await supabase
    .from('scope_versions')
    .select('*', { count: 'exact' })

  console.log(`\n📐 Scope Versions: ${scopeVersionsCount}`)

  console.log('\n' + '='.repeat(60))
}

if (require.main === module) {
  checkImportedData().catch(console.error)
}

export { checkImportedData }
