/**
 * Seed Test Data
 * Creates sample clients, deals, transcripts, and hours for testing
 */
import { config } from 'dotenv'
import { resolve } from 'path'

// Load environment variables from .env.local
config({ path: resolve(process.cwd(), '.env.local') })

import { createAdminClient } from '../src/lib/supabase/admin'

async function seedTestData() {
  console.log('\\n🌱 Seeding test data...')
  console.log('='.repeat(60))

  const supabase = createAdminClient()

  try {
    // Create test clients
    console.log('\\n👥 Creating test clients...')

    const clients = [
      { name: 'W23', industry: 'Lead Generation', primary_contact_name: 'Coco' },
      { name: 'Heritage Project Management', industry: 'Construction', primary_contact_name: 'Foreman' },
      { name: 'VHC Benefits', industry: 'Healthcare', primary_contact_name: 'Vera' },
    ]

    const createdClients: any[] = []

    for (const client of clients) {
      const { data, error } = await supabase
        .from('clients')
        .insert(client)
        .select()
        .single()

      if (error) {
        console.error(`   ❌ Error creating ${client.name}:`, error.message)
      } else {
        createdClients.push(data)
        console.log(`   ✅ Created: ${client.name}`)
      }
    }

    // Create test deals
    console.log('\\n💼 Creating test deals...')

    const deals = [
      {
        client_id: createdClients[0]?.id,
        employee_name: 'Avery',
        status: 'in_delivery',
        phase: 'build',
        deal_type: 'ai_employee',
        deal_size: 'medium',
        estimated_value: 45000,
        estimated_hours: 400,
        confidence_score: 75,
      },
      {
        client_id: createdClients[1]?.id,
        employee_name: 'Mason',
        status: 'in_delivery',
        phase: 'testing',
        deal_type: 'ai_employee',
        deal_size: 'large',
        estimated_value: 80000,
        estimated_hours: 600,
        confidence_score: 90,
      },
      {
        client_id: createdClients[2]?.id,
        employee_name: 'Avery',
        status: 'in_scoping',
        phase: 'discovery',
        deal_type: 'ai_employee',
        deal_size: 'small',
        estimated_value: 25000,
        estimated_hours: 200,
        confidence_score: 60,
      },
    ]

    const createdDeals: any[] = []

    for (let i = 0; i < deals.length; i++) {
      if (!deals[i].client_id) continue

      const { data, error } = await supabase
        .from('deals')
        .insert(deals[i])
        .select()
        .single()

      if (error) {
        console.error(`   ❌ Error creating deal:`, error.message)
      } else {
        createdDeals.push(data)
        console.log(`   ✅ Created deal for: ${clients[i].name}`)
      }
    }

    // Create test transcripts
    console.log('\\n📝 Creating test transcripts...')

    const transcripts = [
      {
        deal_id: createdDeals[0]?.id,
        title: 'W23 - Weekly Check-in',
        meeting_date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
        duration_minutes: 45,
        participants: ['Coco', 'Dean', 'Avery'],
        full_text: 'Discussion about lead generation workflow. Client is happy with progress. Need to add email integration next week.',
        summary: 'Positive progress update. Next step: email integration.',
      },
      {
        deal_id: createdDeals[1]?.id,
        title: 'Heritage - Testing Review',
        meeting_date: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        duration_minutes: 60,
        participants: ['Foreman', 'Mason', 'Tauseef'],
        full_text: 'Testing phase going well. Found a few edge cases in the project tracking module. Planning to deploy next week.',
        summary: 'Testing progressing well. Minor issues found, deployment planned.',
      },
    ]

    for (const transcript of transcripts) {
      if (!transcript.deal_id) continue

      const { error } = await supabase.from('transcripts').insert(transcript)

      if (error) {
        console.error(`   ❌ Error creating transcript:`, error.message)
      } else {
        console.log(`   ✅ Created: ${transcript.title}`)
      }
    }

    // Create test hours entries
    console.log('\\n⏰ Creating test hours entries...')

    const hoursEntries: any[] = []

    for (let week = 0; week < 4; week++) {
      for (let day = 0; day < 5; day++) {
        const date = new Date()
        date.setDate(date.getDate() - (week * 7 + day))

        if (createdDeals[0]) {
          hoursEntries.push({
            deal_id: createdDeals[0].id,
            date: date.toISOString().split('T')[0],
            hours: 4 + Math.random() * 4,
            description: 'Development work on lead generation system',
            user_name: 'Avery',
            billable: true,
          })
        }

        if (createdDeals[1] && week < 3) {
          hoursEntries.push({
            deal_id: createdDeals[1].id,
            date: date.toISOString().split('T')[0],
            hours: 3 + Math.random() * 5,
            description: 'Testing and bug fixes',
            user_name: 'Mason',
            billable: true,
          })
        }
      }
    }

    const { error: hoursError } = await supabase
      .from('hours_entries')
      .insert(hoursEntries)

    if (hoursError) {
      console.error('   ❌ Error creating hours:', hoursError.message)
    } else {
      console.log(`   ✅ Created ${hoursEntries.length} hours entries`)
    }

    console.log('\\n' + '='.repeat(60))
    console.log('✅ Test data seeded successfully!')
    console.log(`   Clients: ${createdClients.length}`)
    console.log(`   Deals: ${createdDeals.length}`)
    console.log(`   Transcripts: 2`)
    console.log(`   Hours entries: ${hoursEntries.length}`)
    console.log('\\n💡 You can now login and see the data in the dashboard!')
    console.log('='.repeat(60))

  } catch (error: any) {
    console.error('\\n❌ Error seeding data:', error.message)
    process.exit(1)
  }
}

seedTestData()
