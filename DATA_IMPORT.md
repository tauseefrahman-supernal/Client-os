# Data Import Guide

## 🎉 Phase 0 Data Infrastructure Complete!

All data import tools are ready. You have three options to populate your database:

1. **Test Data** (Quickest) - Seed with sample data to see the system working
2. **Real Data** - Import your actual clients, transcripts, and hours
3. **Hybrid** - Start with test data, then gradually import real data

---

## Option 1: Quick Start with Test Data ⚡

**Use this to see the system working immediately.**

###Run:
```bash
npx tsx scripts/seed-test-data.ts
```

**What it creates:**
- ✅ 3 test clients (W23, Heritage, VHC)
- ✅ 3 test deals (2 in delivery, 1 in scoping)
- ✅ 2 test transcripts
- ✅ ~140 hours entries (past 4 weeks)

**Then:**
1. Run `npm run dev`
2. Login at [http://localhost:3001](http://localhost:3001)
3. See your dashboard populated with test data!

---

## Option 2: Import Real Data 📊

### Step 2.1: Import Clients from Spreadsheet

**What you need:**
- Master Scoping Spreadsheet (.xlsx file)
- Know which columns map to which fields

**Example column mapping:**
```typescript
{
  clientName: 'Client Name',      // Required
  employee: 'Employee',           // Required
  dealStatus: 'Status',           // Required
  estimatedValue: 'Value ($)',
  estimatedHours: 'Hours',
  confidence: 'Confidence (%)',
  industry: 'Industry',
  contactName: 'Primary Contact',
  // ... etc
}
```

**Dry run first (preview without importing):**
```bash
npx tsx scripts/import-clients.ts /path/to/spreadsheet.xlsx --dry-run
```

**Import specific test clients:**
```bash
npx tsx scripts/import-clients.ts /path/to/spreadsheet.xlsx \\
  --test-clients="W23,VHC"
```

**Import all:**
```bash
npx tsx scripts/import-clients.ts /path/to/spreadsheet.xlsx
```

**Customize the script:**
Edit `scripts/import-clients.ts` line 185 to match your spreadsheet columns:
```typescript
const columnMapping = {
  clientName: 'Your Column Name Here',
  employee: 'Your Employee Column',
  // ... customize all mappings
}
```

---

### Step 2.2: Import Fathom Transcripts

**What you need:**
- Fathom API key (already in .env.local ✅)
- Client name → Client ID mappings
- Contact names to help auto-map transcripts

**Test Fathom connection:**
```typescript
// Create test script: scripts/test-fathom.ts
import { createFathomClient } from '../src/lib/fathom/client'

async function test() {
  const client = createFathomClient()
  const connected = await client.testConnection()
  console.log('Fathom connected:', connected)

  const recordings = await client.listRecordings({ limit: 5 })
  console.log('Recent recordings:', recordings.map(r => r.title))
}

test()
```

```bash
npx tsx scripts/test-fathom.ts
```

**Import transcripts:**
```typescript
// Create import script: scripts/import-transcripts.ts
import { createTranscriptSyncService } from '../src/lib/fathom/sync'

async function importTranscripts() {
  const service = createTranscriptSyncService()

  // Define mappings to help auto-match
  const clientMappings = {
    'W23': 'client-uuid-here',
    'Heritage': 'client-uuid-here',
    // ... get these from Supabase
  }

  const contactNameMappings = {
    'Coco': 'W23',
    'Foreman': 'Heritage',
    'Vera': 'VHC',
  }

  const result = await service.syncTranscripts({
    clientMappings,
    contactNameMappings,
    dryRun: true, // Remove for actual import
  })

  console.log('Import result:', result)
}

importTranscripts()
```

**Note:** Unmapped transcripts will be logged. You can manually map them in Supabase dashboard.

---

### Step 2.3: Import Hours Data (CSV)

**What you need:**
- SuperOps hours CSV (one or more clients)
- Know the CSV format/columns

**CSV format expected:**
```csv
Date,Hours,Description,User,Billable,Project
2025-01-15,6.5,"Development work",Avery,Yes,W23
2025-01-16,4.0,"Bug fixes",Mason,Yes,Heritage
```

**Sample CSV parser:**
```typescript
import { parseHoursCSV } from '../src/lib/hours/csv-parser'
import { createAdminClient } from '../src/lib/supabase/admin'
import { readFileSync } from 'fs'

async function importHours(csvPath: string, dealId: string) {
  const csvText = readFileSync(csvPath, 'utf-8')

  // Customize column mapping if needed
  const parsed = parseHoursCSV(csvText, {
    date: 'Date',
    hours: 'Hours',
    description: 'Description',
    userName: 'User',
    billable: 'Billable',
  })

  console.log(`Parsed ${parsed.rows.length} hours entries`)
  console.log(`Total hours: ${parsed.totalHours}`)
  console.log(`Date range: ${parsed.dateRange.start} to ${parsed.dateRange.end}`)

  // Import to Supabase
  const supabase = createAdminClient()

  const entries = parsed.rows.map(row => ({
    deal_id: dealId,
    date: row.date,
    hours: row.hours,
    description: row.description,
    user_name: row.userName,
    billable: row.billable ?? true,
  }))

  const { error } = await supabase
    .from('hours_entries')
    .insert(entries)

  if (error) {
    console.error('Error importing:', error)
  } else {
    console.log('✅ Imported successfully!')
  }
}

// Usage
importHours('/path/to/hours.csv', 'deal-uuid-here')
```

---

## Option 3: Hybrid Approach (Recommended) 🎯

**Best for getting started quickly while preparing real data:**

1. **Seed test data** to see the system working:
   ```bash
   npx tsx scripts/seed-test-data.ts
   ```

2. **Login and explore** the dashboard with test data

3. **Import 2-3 real clients** to validate your column mappings:
   ```bash
   npx tsx scripts/import-clients.ts your-sheet.xlsx \\
     --test-clients="ClientA,ClientB" --dry-run
   ```

4. **Import real transcripts** for those clients

5. **Once validated**, import all remaining data

---

## Getting Client/Deal IDs for Mappings

**Option A: Query via Supabase dashboard**
1. Go to Table Editor
2. View `clients` table
3. Copy the `id` column values

**Option B: Query via script:**
```typescript
import { createAdminClient } from '../src/lib/supabase/admin'

async function getClientMappings() {
  const supabase = createAdminClient()

  const { data: clients } = await supabase
    .from('clients')
    .select('id, name')

  const mappings: Record<string, string> = {}
  clients?.forEach(c => {
    mappings[c.name] = c.id
  })

  console.log('Client mappings:', JSON.stringify(mappings, null, 2))
  return mappings
}

getClientMappings()
```

---

## Troubleshooting

### Issue: Excel import fails with "Column not found"

**Fix:** Edit `scripts/import-clients.ts` line 185 to match your spreadsheet:
```bash
# First, preview your spreadsheet columns:
npx tsx scripts/import-clients.ts your-sheet.xlsx --dry-run

# You'll see: "Found columns: Client Name, Status, Hours, ..."
# Update columnMapping to match those exact names
```

### Issue: Fathom API returns 401 Unauthorized

**Fix:** Verify FATHOM_API_KEY in `.env.local` is correct:
```bash
# Test with curl:
curl -H "Authorization: Bearer $FATHOM_API_KEY" \\
  https://api.fathom.video/v1/recordings?limit=1
```

### Issue: Transcripts not mapping to clients

**Reasons:**
- Client names don't appear in transcript titles
- Participant names not in contactNameMappings
- Fuzzy matching failed

**Fix:** Check the "unmapped" list in sync results, then manually update in Supabase:
```sql
UPDATE transcripts
SET deal_id = 'correct-deal-uuid'
WHERE id = 'transcript-uuid';
```

### Issue: Hours CSV parsing fails

**Fix:** Check CSV format matches parser expectations:
```typescript
// Test parsing first:
import { validateHoursCSV } from '../src/lib/hours/csv-parser'
import { readFileSync } from 'fs'

const csv = readFileSync('your-file.csv', 'utf-8')
const validation = validateHoursCSV(csv)

console.log('Valid:', validation.valid)
console.log('Errors:', validation.errors)
```

---

## Next Steps After Import

Once you have data imported:

1. **Verify in Supabase dashboard:**
   - Check `clients` table has records
   - Check `deals` table has records
   - Check `transcripts` are linked to deals
   - Check `hours_entries` are linked to deals

2. **Login to the app:**
   ```bash
   npm run dev
   ```

3. **See the Delivery Dashboard** (Phase 1 - coming next!)
   - View all active projects
   - See hours burndown charts
   - Check transcript timelines

---

## Data Import Checklist

- [ ] Supabase credentials configured
- [ ] Admin user created
- [ ] Can login to app
- [ ] Choose import strategy (test/real/hybrid)
- [ ] If real data: Prepare spreadsheet with correct columns
- [ ] If real data: Get Fathom API credentials ready
- [ ] If real data: Get SuperOps hours CSV
- [ ] Run import scripts with --dry-run first
- [ ] Verify data in Supabase dashboard
- [ ] Login and see data in app

---

## Ready for Phase 1!

Once you have data in the system, I'll build:
- **Delivery Dashboard** - See all projects with health status
- **Client Detail Pages** - Deep dive into any client
- **Transcript Timeline** - View all meeting history
- **Hours Tracking** - Burndown charts and budget monitoring
- **Weekly Digest Generator** - AI-powered project summaries

Let me know when you're ready to continue!
