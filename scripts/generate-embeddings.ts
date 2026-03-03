/**
 * Generate Embeddings for All Transcripts
 *
 * Batch processes transcripts to generate OpenAI embeddings for vector search
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { vectorSearch } from '../src/lib/ai/vector-search'
import { createAdminClient } from '../src/lib/supabase/admin'

config({ path: resolve(process.cwd(), '.env.local') })

async function generateEmbeddings() {
  console.log('\n🔮 Generating Vector Embeddings for Transcripts')
  console.log('='.repeat(60))

  const supabase = createAdminClient()

  // Check current embedding status
  const { data: stats } = await supabase
    .from('v_embedding_stats')
    .select('*')
    .single()

  if (stats) {
    console.log('\n📊 Current Status:')
    console.log(`   Total transcripts: ${stats.total_transcripts}`)
    console.log(`   Already embedded: ${stats.embedded_transcripts}`)
    console.log(`   Missing embeddings: ${stats.missing_embeddings}`)
    console.log(`   Progress: ${stats.embed_percentage}%`)
  }

  if (stats && stats.missing_embeddings === 0) {
    console.log('\n✅ All transcripts already have embeddings!')
    console.log('='.repeat(60))
    return
  }

  console.log('\n🚀 Starting batch embedding process...')
  console.log('   Processing 20 transcripts at a time')
  console.log('   Rate limit: 100ms between requests\n')

  let totalProcessed = 0
  let totalErrors = 0
  let batchNumber = 1

  // Process in batches until all done
  while (true) {
    console.log(`\n📦 Batch ${batchNumber}:`)
    console.log('-'.repeat(60))

    const { processed, errors } = await vectorSearch.batchEmbedTranscripts(20)

    totalProcessed += processed
    totalErrors += errors

    if (processed === 0) {
      // No more transcripts to process
      break
    }

    batchNumber++

    // Brief pause between batches
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }

  // Final stats
  const { data: finalStats } = await supabase
    .from('v_embedding_stats')
    .select('*')
    .single()

  console.log('\n' + '='.repeat(60))
  console.log('✅ Embedding Generation Complete!')
  console.log(`\n📊 Final Results:`)
  console.log(`   Total processed: ${totalProcessed}`)
  console.log(`   Errors: ${totalErrors}`)

  if (finalStats) {
    console.log(`\n📈 Database Status:`)
    console.log(`   Total transcripts: ${finalStats.total_transcripts}`)
    console.log(`   Embedded: ${finalStats.embedded_transcripts}`)
    console.log(`   Missing: ${finalStats.missing_embeddings}`)
    console.log(`   Coverage: ${finalStats.embed_percentage}%`)
  }

  if (totalErrors > 0) {
    console.log(`\n⚠️  ${totalErrors} transcripts failed to embed.`)
    console.log(`   Run this script again to retry failed transcripts.`)
  }

  console.log('='.repeat(60))
}

if (require.main === module) {
  generateEmbeddings()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('\n❌ Fatal error:', error)
      process.exit(1)
    })
}

export { generateEmbeddings }
