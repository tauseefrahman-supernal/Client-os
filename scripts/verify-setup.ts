/**
 * Phase 0 Setup Verification
 * Checks all requirements are met
 */

import { existsSync, readFileSync } from 'fs'
import { resolve } from 'path'

interface CheckResult {
  name: string
  status: 'pass' | 'fail' | 'warning'
  message: string
}

const results: CheckResult[] = []

function check(name: string, condition: boolean, passMsg: string, failMsg: string) {
  results.push({
    name,
    status: condition ? 'pass' : 'fail',
    message: condition ? passMsg : failMsg,
  })
}

function warn(name: string, message: string) {
  results.push({
    name,
    status: 'warning',
    message,
  })
}

async function verify() {
  console.log('\n🔍 Phase 0 Setup Verification')
  console.log('='.repeat(60))

  // 1. Check environment variables
  console.log('\n📋 Checking environment variables...')
  
  const envPath = resolve(process.cwd(), '.env.local')
  const envExists = existsSync(envPath)
  check(
    'Environment file',
    envExists,
    '.env.local exists',
    '.env.local not found'
  )

  if (envExists) {
    const envContent = readFileSync(envPath, 'utf-8')
    
    const hasSupabaseUrl = envContent.includes('NEXT_PUBLIC_SUPABASE_URL=https://')
    const hasSupabaseAnon = envContent.includes('NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ')
    const hasSupabaseService = envContent.includes('SUPABASE_SERVICE_ROLE_KEY=eyJ')
    const hasSupabaseProject = envContent.includes('SUPABASE_PROJECT_ID=')
    const hasAnthropic = envContent.includes('ANTHROPIC_API_KEY=sk-ant-')
    const hasOpenAI = envContent.includes('OPENAI_API_KEY=sk-')
    const hasFathom = envContent.includes('FATHOM_API_KEY=')

    check('Supabase URL', hasSupabaseUrl, 'Configured', 'Missing or empty')
    check('Supabase Anon Key', hasSupabaseAnon, 'Configured', 'Missing or empty')
    check('Supabase Service Key', hasSupabaseService, 'Configured', 'Missing or empty')
    check('Supabase Project ID', hasSupabaseProject, 'Configured', 'Missing or empty')
    check('Anthropic API Key', hasAnthropic, 'Configured ✨', 'Missing - needed for Phase 1')
    check('OpenAI API Key', hasOpenAI, 'Configured', 'Missing - needed for Phase 3')
    check('Fathom API Key', hasFathom, 'Configured', 'Missing - needed for transcript import')
  }

  // 2. Check TypeScript compilation
  console.log('\n⚙️  Checking TypeScript...')
  
  const tsConfigExists = existsSync('tsconfig.json')
  check('tsconfig.json', tsConfigExists, 'Exists', 'Missing')

  const typesExist = existsSync('src/types/database.ts')
  check('Database types', typesExist, 'Generated', 'Missing')

  // 3. Check critical files
  console.log('\n📂 Checking project files...')

  const criticalFiles = [
    'src/app/layout.tsx',
    'src/app/page.tsx',
    'src/app/login/page.tsx',
    'src/middleware.ts',
    'src/lib/supabase/client.ts',
    'src/lib/supabase/server.ts',
    'src/lib/supabase/admin.ts',
    'src/lib/import/excel-parser.ts',
    'src/lib/fathom/client.ts',
    'src/lib/fathom/sync.ts',
    'src/lib/hours/csv-parser.ts',
    'scripts/create-admin-user.ts',
    'scripts/seed-test-data.ts',
    'scripts/import-clients.ts',
  ]

  let allFilesExist = true
  for (const file of criticalFiles) {
    const exists = existsSync(file)
    if (!exists) {
      allFilesExist = false
      results.push({
        name: `File: ${file}`,
        status: 'fail',
        message: 'Missing',
      })
    }
  }

  if (allFilesExist) {
    check('Critical files', true, `All ${criticalFiles.length} files present`, '')
  }

  // 4. Check dependencies
  console.log('\n📦 Checking dependencies...')
  
  const nodeModulesExists = existsSync('node_modules')
  check('node_modules', nodeModulesExists, 'Dependencies installed', 'Run: npm install')

  const packageJson = JSON.parse(readFileSync('package.json', 'utf-8'))
  const hasShadcn = existsSync('src/components/ui/button.tsx')
  check('shadcn/ui', hasShadcn, 'Components installed', 'Run: npx shadcn@latest add button')

  // 5. Database connection (can't actually test without credentials)
  console.log('\n🗄️  Database setup...')
  
  warn(
    'Database schema',
    'Manual verification required - check Supabase dashboard for 12 tables'
  )
  warn(
    'Database views',
    'Manual verification required - check for v_delivery_health and v_deal_summary'
  )

  // 6. Authentication
  console.log('\n🔐 Authentication...')
  
  warn(
    'Admin user',
    'Manual verification required - run: npx tsx scripts/create-admin-user.ts'
  )

  // 7. Print results
  console.log('\n' + '='.repeat(60))
  console.log('📊 VERIFICATION RESULTS')
  console.log('='.repeat(60))

  const passed = results.filter(r => r.status === 'pass').length
  const failed = results.filter(r => r.status === 'fail').length
  const warnings = results.filter(r => r.status === 'warning').length

  for (const result of results) {
    const icon = result.status === 'pass' ? '✅' : result.status === 'fail' ? '❌' : '⚠️'
    const color = result.status === 'pass' ? '\x1b[32m' : result.status === 'fail' ? '\x1b[31m' : '\x1b[33m'
    const reset = '\x1b[0m'
    console.log(`${icon} ${color}${result.name}${reset}: ${result.message}`)
  }

  console.log('\n' + '='.repeat(60))
  console.log(`✅ Passed: ${passed}`)
  console.log(`❌ Failed: ${failed}`)
  console.log(`⚠️  Warnings: ${warnings}`)
  console.log('='.repeat(60))

  if (failed === 0) {
    console.log('\n🎉 Phase 0 verification PASSED!')
    console.log('✨ Ready to proceed with data import and Phase 1')
  } else {
    console.log('\n⚠️  Some checks failed - please fix the issues above')
    process.exit(1)
  }
}

verify()
