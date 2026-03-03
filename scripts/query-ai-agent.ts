/**
 * Query AI Context Agent
 *
 * Interactive CLI to query your meeting transcripts
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { ContextAgent } from '../src/lib/ai/context-agent'

config({ path: resolve(process.cwd(), '.env.local') })

async function queryAgent() {
  console.log('\n🤖 Supernal AI Context Agent')
  console.log('='.repeat(60))

  const agent = new ContextAgent()

  // Get question from command line argument
  const question = process.argv.slice(2).join(' ')

  if (!question) {
    console.log('\nUsage: npx tsx scripts/query-ai-agent.ts "your question here"')
    console.log('\nExample questions:')
    console.log('  - "What modules are similar between Adam Hodson and Heritage?"')
    console.log('  - "What did W23 say about lead quality?"')
    console.log('  - "Which clients use Retell AI?"')
    console.log('  - "What are the main technical challenges for Heritage?"')
    process.exit(0)
  }

  console.log(`\n❓ Question: ${question}`)
  console.log('\n🔍 Searching transcripts...\n')

  try {
    const result = await agent.query(question)

    console.log('='.repeat(60))
    console.log(`\n💬 Answer (${result.confidence}% confidence):\n`)
    console.log(result.answer)

    if (result.sources.length > 0) {
      console.log(`\n\n📚 Sources (${result.sources.length} transcripts):`)
      result.sources.forEach((source, i) => {
        console.log(`\n${i + 1}. ${source.client_name} - ${source.title}`)
        console.log(`   Date: ${source.date}`)
        console.log(`   Excerpt: ${source.excerpt}...`)
      })
    }

    console.log('\n' + '='.repeat(60))
  } catch (error: any) {
    console.error('\n❌ Error:', error.message)
    process.exit(1)
  }
}

if (require.main === module) {
  queryAgent().catch(console.error)
}

export { queryAgent }
