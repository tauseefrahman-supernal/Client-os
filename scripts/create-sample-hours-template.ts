import * as XLSX from 'xlsx'
import path from 'path'

function createSampleTemplate() {
  console.log('📝 Creating sample hours template...\n')

  // Sample data
  const sampleData = [
    {
      client_name: 'JetHQ',
      date: '2026-02-01',
      hours: 8,
      module_name: 'Initial Setup & Configuration',
      description: 'Setup development environment and project structure',
      worker_name: 'Mason',
    },
    {
      client_name: 'JetHQ',
      date: '2026-02-02',
      hours: 6,
      module_name: 'Core Feature Development',
      description: 'Built authentication flow',
      worker_name: 'Mason',
    },
    {
      client_name: 'W23',
      date: '2026-02-01',
      hours: 4,
      module_name: 'Initial Setup & Configuration',
      description: 'Initial client kickoff and requirements gathering',
      worker_name: 'Mason',
    },
    {
      client_name: 'Adam Hodson CPA',
      date: '2026-02-03',
      hours: 5,
      module_name: 'Core Feature Development',
      description: 'API integration work',
      worker_name: 'Mason',
    },
  ]

  // Create workbook
  const worksheet = XLSX.utils.json_to_sheet(sampleData)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Hours')

  // Set column widths
  worksheet['!cols'] = [
    { wch: 25 }, // client_name
    { wch: 12 }, // date
    { wch: 8 },  // hours
    { wch: 30 }, // module_name
    { wch: 50 }, // description
    { wch: 25 }, // user_email
  ]

  // Save file
  const outputPath = path.join(process.cwd(), 'hours-template.xlsx')
  XLSX.writeFile(workbook, outputPath)

  console.log(`✅ Template created: ${outputPath}`)
  console.log('\nColumns:')
  console.log('  - client_name (REQUIRED): Must match existing client exactly')
  console.log('  - date (REQUIRED): Format YYYY-MM-DD')
  console.log('  - hours (REQUIRED): Number of hours worked')
  console.log('  - module_name (optional): Name of module (must match scope)')
  console.log('  - description (optional): Description of work')
  console.log('  - worker_name (optional): Who did the work (e.g., "Mason")')
  console.log('\nActive clients you can use:')
  console.log('  - JetHQ')
  console.log('  - Heritage Phase - 2')
  console.log('  - Drystone Expansion')
  console.log('  - Sunflower Wellness')
  console.log('  - Adam Hodson CPA')
  console.log('  - W23')
}

createSampleTemplate()
