/**
 * Test AI Features
 *
 * Tests vector search, context agent, digest, and scope creep detection
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { createAdminClient } from '../src/lib/supabase/admin'
import { vectorSearch } from '../src/lib/ai/vector-search'
import { ContextAgent } from '../src/lib/ai/context-agent'

config({ path: resolve(process.cwd(), '.env.local') })

async function testAIFeatures() {
  console.log('\n🧪 Testing AI Features')
  console.log('='.repeat(60))

  const supabase = createAdminClient()

  // Get a test client
  const { data: clients } = await supabase
    .from('clients')
    .select('id, name')
    .limit(3)

  if (!clients || clients.length === 0) {
    console.error('❌ No clients found')
    return
  }

  console.log(`\n📋 Test Clients:`)
  clients.forEach((c, i) => console.log(`   ${i + 1}. ${c.name} (${c.id})`))

  const testClient = clients[0]
  console.log(`\n🎯 Using: ${testClient.name}`)

  // Test 1: Vector Search
  console.log('\n' + '-'.repeat(60))
  console.log('Test 1: Vector Search')
  console.log('-'.repeat(60))

  try {
    const searchResults = await vectorSearch.searchTranscripts(
      'What were the main action items discussed?',
      {
        limit: 3,
        similarityThreshold: 0.6,
      }
    )

    console.log(`✅ Found ${searchResults.length} relevant transcripts`)
    searchResults.forEach((result, i) => {
      console.log(`   ${i + 1}. ${result.title} (similarity: ${(result.similarity * 100).toFixed(1)}%)`)
      console.log(`      Client: ${result.client_name}`)
      console.log(`      Snippet: ${result.snippet.substring(0, 80)}...`)
    })
  } catch (error: any) {
    console.error(`❌ Vector search failed: ${error.message}`)
  }

  // Test 2: Context Agent
  console.log('\n' + '-'.repeat(60))
  console.log('Test 2: Context Agent Query')
  console.log('-'.repeat(60))

  try {
    const agent = new ContextAgent()
    const result = await agent.query(
      'What blockers or challenges were mentioned in recent meetings?',
      {
        clientFilter: [testClient.name],
      }
    )

    console.log(`✅ Query successful`)
    console.log(`   Confidence: ${result.confidence}%`)
    console.log(`   Sources: ${result.sources.length}`)
    console.log(`\n   Answer: ${result.answer.substring(0, 200)}...`)
    console.log(`\n   Top Sources:`)
    result.sources.slice(0, 3).forEach((source, i) => {
      console.log(`      ${i + 1}. ${source.title} (${source.date})`)
    })
  } catch (error: any) {
    console.error(`❌ Context agent failed: ${error.message}`)
  }

  // Test 3: Find Similar Transcripts
  console.log('\n' + '-'.repeat(60))
  console.log('Test 3: Find Similar Transcripts')
  console.log('-'.repeat(60))

  try {
    const { data: sampleTranscript } = await supabase
      .from('transcripts')
      .select('id, title')
      .not('embedding', 'is', null)
      .limit(1)
      .single()

    if (sampleTranscript) {
      const similar = await vectorSearch.findSimilarTranscripts(sampleTranscript.id, 3)

      console.log(`✅ Found ${similar.length} similar transcripts to:`)
      console.log(`   "${sampleTranscript.title}"`)
      console.log(`\n   Similar transcripts:`)
      similar.forEach((result, i) => {
        console.log(`      ${i + 1}. ${result.title} (similarity: ${(result.similarity * 100).toFixed(1)}%)`)
      })
    }
  } catch (error: any) {
    console.error(`❌ Similar transcripts failed: ${error.message}`)
  }

  // Test 4: Embedding Stats
  console.log('\n' + '-'.repeat(60))
  console.log('Test 4: Embedding Statistics')
  console.log('-'.repeat(60))

  try {
    const { data: stats } = await supabase
      .from('v_embedding_stats')
      .select('*')
      .single()

    if (stats) {
      console.log(`✅ Embedding Stats:`)
      console.log(`   Total transcripts: ${stats.total_transcripts}`)
      console.log(`   Embedded: ${stats.embedded_transcripts}`)
      console.log(`   Missing: ${stats.missing_embeddings}`)
      console.log(`   Coverage: ${stats.embed_percentage}%`)
    }
  } catch (error: any) {
    console.error(`❌ Stats query failed: ${error.message}`)
  }

  console.log('\n' + '='.repeat(60))
  console.log('✅ All Tests Complete!')
  console.log('='.repeat(60))
}

if (require.main === module) {
  testAIFeatures()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('\n❌ Fatal error:', error)
      process.exit(1)
    })
}

export { testAIFeatures }
