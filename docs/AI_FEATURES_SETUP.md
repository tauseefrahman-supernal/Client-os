# AI Features Setup Guide

This guide explains how to set up and use the AI-powered features for querying transcripts, generating weekly digests, and detecting scope creep.

## Overview

The AI features include:

1. **Vector Search** - Semantic search across all transcripts using OpenAI embeddings
2. **Context Agent** - Natural language querying of client data
3. **Weekly Digest Generator** - AI-generated summaries of weekly activities
4. **Scope Creep Detector** - AI analysis of scope expansion beyond original agreement

## Prerequisites

You need the following API keys in your `.env.local`:

```bash
# Required for all AI features
ANTHROPIC_API_KEY=sk-ant-...

# Required for vector search
OPENAI_API_KEY=sk-proj-...

# Already configured
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

## Step 1: Database Migration

Apply the vector search migration to add pgvector support:

### Option A: Via Supabase Dashboard

1. Go to https://supabase.com/dashboard/project/[your-project-id]/sql/new
2. Copy the contents of `supabase/migrations/add_vector_search.sql`
3. Paste and execute the SQL

### Option B: Via Supabase CLI

```bash
npx supabase db push
```

### What This Migration Does

- Enables `pgvector` extension for vector similarity search
- Adds `embedding` column to `transcripts` table (1536 dimensions for OpenAI text-embedding-3-small)
- Creates `search_transcripts()` RPC function for vector similarity queries
- Creates `find_similar_transcripts()` function to find related transcripts
- Creates `v_embedding_stats` view to track embedding progress

## Step 2: Generate Embeddings

Generate vector embeddings for all existing transcripts:

```bash
npx tsx scripts/generate-embeddings.ts
```

### What This Does

- Processes transcripts in batches of 20
- Generates embeddings using OpenAI `text-embedding-3-small` model
- Stores embeddings in the `transcripts.embedding` column
- Shows progress: embedded vs total transcripts
- Handles rate limiting (100ms between requests)

### Expected Output

```
🔮 Generating Vector Embeddings for Transcripts
============================================================

📊 Current Status:
   Total transcripts: 154
   Already embedded: 0
   Missing embeddings: 154
   Progress: 0%

🚀 Starting batch embedding process...
   Processing 20 transcripts at a time
   Rate limit: 100ms between requests

📦 Batch 1:
------------------------------------------------------------
   ✅ 1/20: Weekly Call - W23...
   ✅ 2/20: VHC Scoping Session...
   ...
   ✅ 20/20: Heritage Kickoff...

📦 Batch 2:
...

============================================================
✅ Embedding Generation Complete!

📊 Final Results:
   Total processed: 154
   Errors: 0

📈 Database Status:
   Total transcripts: 154
   Embedded: 154
   Missing: 0
   Coverage: 100%
============================================================
```

### Running Time

- ~20-30 seconds per batch of 20 transcripts
- For 154 transcripts: approximately 2-3 minutes total

### Cost Estimate

OpenAI `text-embedding-3-small` pricing:
- $0.020 per 1M tokens
- Average transcript: ~2000 tokens
- 154 transcripts × 2000 tokens = 308,000 tokens
- Cost: ~$0.006 (less than 1 cent)

## Step 3: Test the API Endpoints

### Query API

Test the Context Agent query endpoint:

```bash
curl -X POST http://localhost:3000/api/ai/query \
  -H "Content-Type: application/json" \
  -d '{
    "question": "What were the main blockers mentioned in recent meetings?",
    "clientId": "uuid-of-client"
  }'
```

Response:
```json
{
  "success": true,
  "data": {
    "answer": "Based on recent meetings, the main blockers were...",
    "sources": [
      {
        "transcript_id": "...",
        "title": "Weekly Call - W23",
        "date": "1/29/2025",
        "excerpt": "We discussed the API rate limiting issue...",
        "client_name": "W23"
      }
    ],
    "confidence": 85
  }
}
```

### Weekly Digest API

Generate a weekly digest:

```bash
curl http://localhost:3000/api/clients/[client-id]/digest?week=0
```

Response:
```json
{
  "success": true,
  "data": {
    "weekStart": "2025-01-27",
    "weekEnd": "2025-02-02",
    "summary": "This week focused on...",
    "keyPoints": ["Completed feature X", "Started work on Y"],
    "actionItems": ["Follow up with client on Z"],
    "risks": ["Potential delay due to..."],
    "progress": "On track for milestone",
    "nextSteps": ["Continue with implementation"]
  }
}
```

### Scope Creep Detection API

Detect scope creep:

```bash
curl http://localhost:3000/api/clients/[client-id]/scope-creep
```

Response:
```json
{
  "success": true,
  "data": {
    "overallRisk": "medium",
    "alerts": [
      {
        "severity": "high",
        "category": "new_feature",
        "description": "Client mentioned needing integration with Salesforce",
        "evidence": "Quote from transcript...",
        "recommendation": "Schedule scoping call to discuss requirements",
        "source": {
          "transcript_id": "...",
          "title": "Weekly Call - W23",
          "date": "1/29/2025"
        }
      }
    ],
    "summary": "Several new features mentioned that weren't in original scope"
  }
}
```

## Step 4: Use Components in Client View

### Add to Client Detail Page

Update `src/app/(dashboard)/clients/[id]/page.tsx`:

```typescript
import { ClientQueryInterface } from '@/components/client/client-query-interface'
import { WeeklyDigestCard } from '@/components/client/weekly-digest-card'
import { ScopeCreepAlerts } from '@/components/client/scope-creep-alerts'

export default function ClientDetailPage({ params }: { params: { id: string } }) {
  const clientId = params.id

  return (
    <div className="space-y-6">
      {/* Existing content... */}

      {/* AI Query Interface */}
      <section>
        <ClientQueryInterface clientId={clientId} clientName="W23" />
      </section>

      {/* Weekly Digest */}
      <section>
        <WeeklyDigestCard clientId={clientId} weekOffset={0} />
      </section>

      {/* Scope Creep Alerts */}
      <section>
        <ScopeCreepAlerts clientId={clientId} />
      </section>
    </div>
  )
}
```

## Component Usage

### ClientQueryInterface

Interactive chat interface for querying client data:

```tsx
<ClientQueryInterface
  clientId="uuid"
  clientName="W23"
/>
```

**Features:**
- Chat-like interface with question/answer history
- Confidence scores (High/Medium/Low badges)
- Source citations with transcript links
- Suggestion prompts for first-time users

**Example Questions:**
- "What were the main action items from recent meetings?"
- "What challenges or blockers were mentioned?"
- "What features or modules were discussed?"
- "What feedback did the client provide?"

### WeeklyDigestCard

AI-generated weekly summaries:

```tsx
<WeeklyDigestCard
  clientId="uuid"
  weekOffset={0}  // 0 = current week, -1 = last week
/>
```

**Features:**
- One-click generation
- Week date range display
- Key points, action items, risks, progress, next steps
- Visual icons for different categories

### ScopeCreepAlerts

Scope expansion detection and alerts:

```tsx
<ScopeCreepAlerts clientId="uuid" />
```

**Features:**
- Overall risk assessment (High/Medium/Low)
- Individual alerts with severity badges
- Evidence from transcripts with source links
- Actionable recommendations

**Alert Categories:**
- New Feature
- Expanded Requirement
- Technical Complexity
- Integration
- Unclear Scope

## How It Works

### Vector Search Flow

1. User asks a question
2. Question is converted to vector embedding via OpenAI
3. `search_transcripts()` RPC finds similar transcript embeddings using cosine distance
4. Top 5-10 most relevant transcripts retrieved
5. Claude analyzes transcripts and generates answer
6. Response includes answer + sources + confidence score

### Weekly Digest Flow

1. User clicks "Generate Weekly Digest"
2. System fetches all transcripts from the specified week for the client
3. Transcripts are analyzed by Claude to extract:
   - Summary of week's activities
   - Key discussion points
   - Action items assigned
   - Risks or blockers identified
   - Progress updates
   - Next week's priorities
4. Structured digest displayed in card

### Scope Creep Detection Flow

1. User clicks "Detect Scope Creep"
2. System fetches original scope (if exists) and all transcripts
3. Claude analyzes transcripts for:
   - New features not in original scope
   - Expanded requirements beyond original agreement
   - Technical complexity increases
   - New integrations mentioned
   - Unclear or changing requirements
4. Generates alerts with severity, evidence, and recommendations
5. Overall risk assessment provided

## Maintenance

### Re-generate Embeddings

Run the script again to process new transcripts:

```bash
npx tsx scripts/generate-embeddings.ts
```

The script is idempotent - it only processes transcripts without embeddings.

### Monitor Embedding Coverage

Check embedding statistics in Supabase:

```sql
SELECT * FROM v_embedding_stats;
```

Result:
```
total_transcripts | embedded_transcripts | missing_embeddings | embed_percentage
        154       |         154          |         0          |      100.00
```

### Automatic Embedding on Import

To automatically generate embeddings when importing new transcripts, add this to your import scripts:

```typescript
import { vectorSearch } from '@/lib/ai/vector-search'

// After importing transcript
await vectorSearch.embedTranscript(transcriptId)
```

## Troubleshooting

### "pgvector extension not found"

**Solution:** Apply the database migration (Step 1)

### "No embeddings found"

**Solution:** Run the embedding generation script (Step 2)

### "OpenAI API error"

**Check:**
- `OPENAI_API_KEY` is set in `.env.local`
- API key is valid and has credits
- Rate limits not exceeded (script has built-in 100ms delay)

### "Low confidence scores"

**Possible causes:**
- Question is too vague or broad
- Not enough transcript data for the client
- Question asks about information not discussed in meetings

**Solution:** Ask more specific questions or check if relevant transcripts exist

### "Failed to generate digest"

**Check:**
- Client has transcripts in the specified week
- `ANTHROPIC_API_KEY` is set and valid
- Client ID is correct

## Performance

### Vector Search Performance

- Search query: ~100-200ms
- Embedding generation: ~500ms per transcript
- RPC function with pgvector index: <50ms for similarity search

### API Response Times

- Query API: 2-4 seconds (depends on Claude processing time)
- Weekly Digest: 3-5 seconds
- Scope Creep Detection: 4-6 seconds

### Optimization Tips

1. **Limit transcript scope** - Use date range filters
2. **Cache digests** - Store generated digests in database
3. **Batch embeddings** - Run during off-peak hours
4. **Use IVFFlat index** - Already configured in migration

## Next Steps

1. **Apply migration** - Enable vector search
2. **Generate embeddings** - Process all transcripts
3. **Test APIs** - Verify endpoints work
4. **Add components** - Integrate into client view
5. **User testing** - Validate with real questions

## Resources

- [OpenAI Embeddings Guide](https://platform.openai.com/docs/guides/embeddings)
- [pgvector Documentation](https://github.com/pgvector/pgvector)
- [Claude API Reference](https://docs.anthropic.com/claude/reference)
- [Supabase Vector Search](https://supabase.com/docs/guides/ai/vector-search)
