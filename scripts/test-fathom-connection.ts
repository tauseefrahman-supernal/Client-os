/**
 * Test Fathom API Connection
 *
 * Diagnose connection issues with Fathom API
 */

import { config } from 'dotenv'
import { resolve } from 'path'

// Load environment variables
config({ path: resolve(process.cwd(), '.env.local') })

async function testFathomConnection() {
  console.log('\n🔍 Testing Fathom API Connection')
  console.log('='.repeat(60))

  const apiKey = process.env.FATHOM_API_KEY
  const baseUrl = process.env.FATHOM_API_URL || 'https://api.fathom.video'

  console.log(`\n📋 Configuration:`)
  console.log(`   Base URL: ${baseUrl}`)
  console.log(`   API Key: ${apiKey?.slice(0, 10)}...${apiKey?.slice(-10)} (${apiKey?.length} chars)`)
  console.log(`   Key prefix: ${apiKey?.slice(0, 3)}`)

  if (!apiKey) {
    console.error('\n❌ No FATHOM_API_KEY found in .env.local')
    process.exit(1)
  }

  // Test 1: Basic fetch with detailed error handling
  console.log(`\n🧪 Test 1: Fetch meetings list`)
  console.log(`   URL: ${baseUrl}/meetings?limit=1`)

  try {
    const response = await fetch(`${baseUrl}/meetings?limit=1`, {
      method: 'GET',
      headers: {
        'X-Api-Key': apiKey,
        'Content-Type': 'application/json',
      },
    })

    console.log(`   Response status: ${response.status} ${response.statusText}`)
    console.log(`   Response headers:`)
    response.headers.forEach((value, key) => {
      console.log(`      ${key}: ${value}`)
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`\n❌ API returned error:`)
      console.error(`   Status: ${response.status}`)
      console.error(`   Body: ${errorText}`)

      // Parse error if JSON
      try {
        const errorJson = JSON.parse(errorText)
        console.error(`\n   Parsed error:`, JSON.stringify(errorJson, null, 2))
      } catch {
        // Not JSON, already printed as text
      }

      process.exit(1)
    }

    const data = await response.json()
    console.log(`\n✅ Success! API connection working.`)
    console.log(`   Response structure:`, Object.keys(data))
    console.log(`   Data:`, JSON.stringify(data, null, 2))
  } catch (error: any) {
    console.error(`\n❌ Fetch failed with error:`)
    console.error(`   Error type: ${error.constructor.name}`)
    console.error(`   Error message: ${error.message}`)
    console.error(`   Error cause:`, error.cause)
    console.error(`\n   Full error:`, error)

    console.log(`\n💡 Possible issues:`)
    console.log(`   1. API key is incorrect (should not start with "ri-")`)
    console.log(`   2. Network connectivity issue`)
    console.log(`   3. Base URL is wrong`)
    console.log(`   4. Firewall blocking the request`)

    process.exit(1)
  }

  console.log('\n' + '='.repeat(60))
}

// Run if executed directly
if (require.main === module) {
  testFathomConnection().catch((error) => {
    console.error('\n❌ Fatal error:', error)
    process.exit(1)
  })
}

export { testFathomConnection }
