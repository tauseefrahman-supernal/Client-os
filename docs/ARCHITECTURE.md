# System Architecture

## Overview

Supernal Client OS is a Next.js application with Supabase backend, designed to manage the full lifecycle of client engagements from scoping through delivery.

## Architecture Layers

```
┌─────────────────────────────────────────────────────────────────────┐
│                        INTERFACE LAYER                               │
│  Next.js App Router │ React Components │ Tailwind CSS               │
├─────────────────────────────────────────────────────────────────────┤
│                      INTELLIGENCE LAYER                              │
│  Claude API │ RAG Pipeline │ Vector Search │ Summarization          │
├─────────────────────────────────────────────────────────────────────┤
│                        API LAYER                                     │
│  Next.js API Routes │ Supabase Edge Functions │ Webhooks            │
├─────────────────────────────────────────────────────────────────────┤
│                       STORAGE LAYER                                  │
│  Supabase Postgres │ pgvector │ Supabase Storage │ Realtime         │
├─────────────────────────────────────────────────────────────────────┤
│                      INGESTION LAYER                                 │
│  Fathom API │ SuperOps API │ CSV Import │ Google Docs API           │
└─────────────────────────────────────────────────────────────────────┘
```

## Component Architecture

### 1. Ingestion Layer

**Fathom Sync Service**
```typescript
// lib/fathom/sync.ts
- fetchAllTranscripts(): Transcript[]
- mapTranscriptToClient(transcript, clients): ClientMatch
- extractActionItems(transcript): ActionItem[]
- storeTranscript(transcript, clientId): void
```

Runs as:
- Initial bulk import (all historical transcripts)
- Scheduled sync every 6 hours (new transcripts)
- Webhook on new recording (if Fathom supports)

**SuperOps Sync Service**
```typescript
// lib/superops/sync.ts
- fetchHoursEntries(projectId): HoursEntry[]
- mapToScopeModule(entry, modules): ModuleMatch
- calculateBurnRate(entries, budget): BurnMetrics
```

**Import Service**
```typescript
// lib/import/spreadsheet.ts
- parseSpreadsheet(file): Client[]
- importClients(clients): void
- reconcileWithExisting(newData, existing): Changes
```

### 2. Storage Layer

**Supabase Postgres**
- Primary data store for all structured data
- Row-level security for team access
- Real-time subscriptions for live updates

**pgvector Extension**
- Vector embeddings for transcript chunks
- Enables semantic search across all transcripts
- Used by RAG pipeline for context retrieval

**Supabase Storage**
- PDF exports
- Uploaded documents
- Generated reports

### 3. Intelligence Layer

**RAG Pipeline**
```typescript
// lib/ai/rag.ts
- chunkTranscript(text): Chunk[]
- generateEmbedding(chunk): number[]
- searchSimilar(query, limit): Chunk[]
- buildContext(chunks): string
```

**Context Agent**
```typescript
// lib/ai/agent.ts
- processQuery(question, clientContext?): Response
- findSimilarModules(moduleId): Module[]
- detectScopeCreep(transcripts, scope): CreepItem[]
- generateProposalDraft(transcript): ProposalDraft
```

**Summarization**
```typescript
// lib/ai/summarize.ts
- summarizeTranscript(text): Summary
- generateWeeklyDigest(clientId, week): Digest
- extractKeyQuotes(transcript): Quote[]
```

### 4. API Layer

**Next.js API Routes**
```
/api/clients/[id]          GET, PATCH client
/api/clients/[id]/deals    GET deals for client
/api/deals/[id]            GET, PATCH deal
/api/deals/[id]/transcripts GET transcripts
/api/deals/[id]/hours      GET hours entries
/api/transcripts/search    POST semantic search
/api/agent/query           POST context agent
/api/reports/weekly        POST generate digest
```

**Supabase Edge Functions**
- `sync-fathom`: Scheduled transcript sync
- `sync-superops`: Scheduled hours sync
- `generate-embeddings`: Process new transcripts
- `webhook-fathom`: Handle new recordings

### 5. Interface Layer

**Page Structure**
```
app/
├── (dashboard)/
│   ├── page.tsx              # Home dashboard
│   ├── pipeline/
│   │   └── page.tsx          # Kanban pipeline
│   ├── clients/
│   │   ├── page.tsx          # Client list
│   │   └── [id]/
│   │       ├── page.tsx      # Client detail
│   │       ├── scoping/      # Scoping tab
│   │       ├── transcripts/  # Transcripts tab
│   │       └── delivery/     # Delivery tab
│   ├── agent/
│   │   └── page.tsx          # AI context agent
│   └── settings/
│       └── page.tsx          # Settings
├── api/                      # API routes
└── layout.tsx                # Root layout
```

**Component Library**
```
components/
├── ui/                       # Base UI (shadcn/ui)
│   ├── button.tsx
│   ├── card.tsx
│   ├── input.tsx
│   └── ...
├── pipeline/
│   ├── kanban-board.tsx
│   ├── deal-card.tsx
│   └── stage-column.tsx
├── client/
│   ├── client-header.tsx
│   ├── scope-summary.tsx
│   ├── transcript-timeline.tsx
│   └── hours-chart.tsx
├── agent/
│   ├── chat-interface.tsx
│   ├── message.tsx
│   └── source-citation.tsx
└── shared/
    ├── confidence-badge.tsx
    ├── status-pill.tsx
    └── search-command.tsx
```

## Data Flow

### Transcript Ingestion Flow
```
Fathom API
    │
    ▼
fetchAllTranscripts()
    │
    ▼
For each transcript:
    ├── mapTranscriptToClient()
    ├── extractActionItems()
    ├── chunkTranscript()
    ├── generateEmbedding() for each chunk
    │
    ▼
Store in Supabase:
    ├── transcripts table (metadata + full text)
    └── transcript_chunks table (chunks + vectors)
```

### Context Agent Query Flow
```
User Question
    │
    ▼
generateEmbedding(question)
    │
    ▼
searchSimilar(embedding, limit=10)
    │
    ▼
buildContext(relevantChunks)
    │
    ▼
Claude API with context + question
    │
    ▼
Response with citations
```

### Scope Creep Detection Flow
```
New Transcript Uploaded
    │
    ▼
extractActionItems(transcript)
    │
    ▼
For each action item:
    ├── Compare to scope modules
    ├── Check if covered
    │
    ▼
If not covered:
    ├── Create change_request record
    ├── Calculate hours impact
    ├── Notify team via Slack
```

## Security Model

**Authentication**
- Supabase Auth with email/password
- Team members only (no external access)
- Session-based with refresh tokens

**Row-Level Security**
```sql
-- All authenticated users can read
CREATE POLICY "Team can read all"
ON clients FOR SELECT
TO authenticated
USING (true);

-- Only specific roles can modify
CREATE POLICY "Admins can modify"
ON clients FOR ALL
TO authenticated
USING (auth.jwt() ->> 'role' = 'admin');
```

**API Security**
- All API routes check authentication
- Service role key for server-side operations
- Rate limiting on AI endpoints

## Performance Considerations

**Database**
- Indexes on frequently queried columns (client_id, deal_id, created_at)
- Partial indexes for active records
- Connection pooling via Supabase

**Vector Search**
- HNSW index on embedding column
- Limit chunk size to ~500 tokens
- Cache frequent queries

**Frontend**
- React Server Components where possible
- Client components for interactive elements
- SWR for data fetching with caching
- Optimistic updates for mutations

## Deployment

**Vercel**
- Automatic deployments from main branch
- Preview deployments for PRs
- Edge runtime for API routes

**Environment Split**
- Development: Local Supabase + local Next.js
- Staging: Supabase project + Vercel preview
- Production: Supabase project + Vercel production

## Monitoring

**Vercel Analytics**
- Page load times
- API response times
- Error tracking

**Supabase Dashboard**
- Database metrics
- Auth events
- Storage usage

**Custom Logging**
- Transcript sync results
- AI query performance
- Scope creep detections
