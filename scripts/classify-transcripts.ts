/**
 * Classify All Transcripts
 *
 * Uses AI to automatically classify transcripts by type
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { TranscriptClassifier } from '../src/lib/ai/transcript-classifier'

config({ path: resolve(process.cwd(), '.env.local') })

async function classifyTranscripts() {
  console.log('\n🤖 AI Transcript Classifier')
  console.log('='.repeat(60))

  const classifier = new TranscriptClassifier()

  try {
    const result = await classifier.classifyAllTranscripts(5)

    console.log('\n' + '='.repeat(60))
    console.log('✅ Classification Complete!')
    console.log(`\n📊 Results:`)
    console.log(`   Total transcripts: ${result.total}`)
    console.log(`   Successfully classified: ${result.classified}`)
    console.log(`   Errors: ${result.errors}`)
    console.log('='.repeat(60))
  } catch (error: any) {
    console.error('\n❌ Error:', error.message)
    process.exit(1)
  }
}

if (require.main === module) {
  classifyTranscripts().catch(console.error)
}

export { classifyTranscripts }
