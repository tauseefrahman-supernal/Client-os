# Supernal Client OS — Claude Code Reference

## Project Overview

An internal operating system for Supernal's client scoping and delivery operations. Replaces scattered Google Docs, spreadsheets, and tribal knowledge with one intelligent platform.

**Owner:** Tauseef (Field Engineering Lead)
**Stack:** Next.js 14 (App Router) + Supabase + Claude API + OpenAI (embeddings)
**Deployment:** Vercel
**Last updated:** 2026-03-04

---

## Quick Start

```bash
npm run dev          # Start dev server (localhost:3000)
npm run build        # Production build
npm run lint         # ESLint check

# Database
npm run db:types     # Regenerate TypeScript types from Supabase schema
npm run db:push      # Push schema changes

# Scripts (run with tsx)
npx tsx scripts/<script>.ts
```

---

## Architecture

### Technology Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14 (App Router), React 18, TypeScript 5 (strict) |
| Styling | Tailwind CSS 3.4, shadcn/ui, Lucide icons |
| Database | Supabase Postgres + pgvector |
| Auth | Supabase Auth (email/password) |
| AI | Claude (Anthropic) for analysis/generation, OpenAI for embeddings |
| Charts | Recharts |
| Data import | csv-parse, xlsx |
| Deployment | Vercel |

### Path Alias

`@/*` maps to `src/*` — always use `@/` imports, never relative `../../` paths.

### Data Model

```
clients → deals → scope_versions → modules
               ↓
          transcripts → transcript_chunks (pgvector embeddings)
               ↓
          change_requests (scope creep)
               |
          proposals, hours_entries
```

Full schema: `supabase/schema.sql` (582 lines) — this is the source of truth.

---

## File Structure

```
Client-os/
├── CLAUDE.md                        # This file
├── docs/
│   ├── ARCHITECTURE.md              # System design & data flows
│   ├── DATA_MODEL.md                # Schema details (438 lines)
│   ├── IMPLEMENTATION_PLAN.md       # Phase-by-phase build guide
│   ├── INTEGRATIONS.md              # Fathom, SuperOps, Claude API specs
│   ├── AI_FEATURES_SETUP.md         # AI services setup guide
│   └── REFERENCE_VHC_SCOPE.md       # Gold standard SOW format
├── supabase/
│   ├── schema.sql                   # Full database DDL (source of truth)
│   └── migrations/
│       ├── add_transcript_classification.sql
│       └── add_vector_search.sql
├── scripts/                         # Run with: npx tsx scripts/<name>.ts
│   ├── seed-test-data.ts
│   ├── import-all-clients.ts
│   ├── import-fathom-full.ts
│   ├── sync-fathom-full.ts
│   ├── classify-transcripts.ts
│   ├── test-delivery-system.ts
│   ├── test-pipeline-features.ts
│   ├── verify-setup.ts
│   └── ...
└── src/
    ├── middleware.ts                 # Auth guard — protects all routes
    ├── app/
    │   ├── layout.tsx               # Root layout (Inter font)
    │   ├── globals.css              # Tailwind base styles
    │   ├── login/page.tsx           # Login page (public)
    │   ├── (dashboard)/             # Route group — all auth-protected
    │   │   ├── layout.tsx           # Sidebar + search wrapper
    │   │   ├── page.tsx             # Home dashboard (stats + alerts)
    │   │   ├── pipeline/page.tsx    # Kanban board (8 stages)
    │   │   ├── clients/
    │   │   │   ├── page.tsx         # Client list with search/sort
    │   │   │   └── [id]/page.tsx    # Client detail (tabbed)
    │   │   ├── delivery/page.tsx    # Delivery health dashboard
    │   │   ├── agent/page.tsx       # AI context agent chat UI
    │   │   └── settings/page.tsx    # Settings
    │   └── api/
    │       ├── ai/query/route.ts    # POST — AI context agent
    │       ├── clients/[id]/
    │       │   ├── digest/route.ts  # GET — weekly digest
    │       │   └── scope-creep/route.ts  # GET — creep detection
    │       └── deals/[id]/
    │           ├── confidence/route.ts   # GET — confidence score
    │           └── digest/route.ts      # GET — deal digest
    ├── components/
    │   ├── ui/                      # 14 shadcn/ui base components
    │   │   └── button, card, dialog, dropdown-menu, label, input,
    │   │       select, separator, tabs, table, textarea, alert,
    │   │       badge, command
    │   ├── layout/
    │   │   └── sidebar.tsx          # Main nav, active route, logout
    │   ├── shared/
    │   │   └── search-command.tsx   # Global search (cmd+k)
    │   ├── dashboard/
    │   │   ├── stat-card.tsx
    │   │   ├── needs-attention-list.tsx
    │   │   └── activity-feed.tsx
    │   ├── pipeline/
    │   │   ├── kanban-board.tsx
    │   │   ├── deal-card.tsx
    │   │   ├── deal-filters.tsx
    │   │   └── deal-side-panel.tsx
    │   ├── delivery/
    │   │   ├── delivery-table.tsx
    │   │   ├── health-badge.tsx
    │   │   ├── hours-progress.tsx
    │   │   └── project-timeline.tsx
    │   └── client/
    │       ├── client-header.tsx
    │       ├── transcript-timeline.tsx
    │       ├── scope-creep-alerts.tsx
    │       ├── scope-creep-list.tsx
    │       ├── module-progress-list.tsx
    │       ├── hours-chart.tsx
    │       ├── hours-burndown-chart.tsx
    │       ├── weekly-digest.tsx
    │       ├── weekly-digest-card.tsx
    │       ├── client-query-interface.tsx
    │       └── delivery-tab.tsx
    ├── lib/
    │   ├── utils.ts                 # cn() for Tailwind class merging
    │   ├── supabase/
    │   │   ├── client.ts            # Browser client (use in 'use client')
    │   │   ├── server.ts            # Server client (use in RSC / API routes)
    │   │   └── admin.ts             # Admin client (service role, scripts only)
    │   ├── ai/
    │   │   ├── context-agent.ts     # RAG query agent (Claude)
    │   │   ├── confidence-scorer.ts # 20-criteria scoring rubric (417 lines)
    │   │   ├── digest-generator.ts  # Weekly summary generation
    │   │   ├── scope-creep-detector.ts
    │   │   ├── transcript-classifier.ts
    │   │   └── vector-search.ts     # OpenAI embeddings + pgvector
    │   ├── fathom/
    │   │   ├── client.ts            # Fathom API wrapper
    │   │   ├── types.ts             # Fathom API types
    │   │   └── sync.ts              # Bulk transcript sync service
    │   ├── auth/
    │   │   └── auth-utils.ts        # getCurrentUser, requireAuth, signOut
    │   ├── hours/
    │   │   └── csv-parser.ts        # SuperOps hours CSV import
    │   └── import/
    │       └── excel-parser.ts      # Spreadsheet import
    └── types/
        ├── database.ts              # Generated Supabase types (313 lines)
        └── index.ts                 # Domain type exports
```

---

## Database Schema (Key Tables)

Always reference `supabase/schema.sql` for the authoritative schema. Key tables:

| Table | Purpose |
|-------|---------|
| `clients` | Companies/organizations |
| `deals` | Individual engagements (has status enum with 11 values) |
| `scope_versions` | Versioned scope docs (auto-incremented version numbers) |
| `modules` | Scope modules based on VHC format |
| `transcripts` | Fathom meeting transcripts |
| `transcript_chunks` | Chunked transcripts with `vector(1536)` embeddings |
| `hours_entries` | Time entries from SuperOps |
| `change_requests` | Scope creep items |
| `proposals` | AI-generated proposal drafts |
| `activity_log` | Audit trail |
| `notifications` | User notifications |
| `weekly_digests` | Cached digest reports |

### Database Views (use these for reads)

- `v_deal_summary` — pipeline aggregation with hours, transcripts, creep count
- `v_delivery_health` — delivery dashboard metrics with health status calculations

### Deal Status Enum

Scoping stages: `proposal` → `feasibility` → `technical_sow`
Active stages: `contracted` → `discovery` → `build` → `testing` → `hypercare`
Terminal: `maintenance`, `complete`, `churned`

---

## Supabase Client Usage

Choose the right client based on context:

```ts
// In React Server Components and API routes:
import { createClient } from '@/lib/supabase/server'
const supabase = createClient()

// In 'use client' components:
import { createClient } from '@/lib/supabase/client'
const supabase = createClient()

// In scripts and admin operations only (bypasses RLS):
import { createClient } from '@/lib/supabase/admin'
const supabase = createClient()
```

---

## AI Services

All AI services live in `src/lib/ai/`.

### ContextAgent (`context-agent.ts`)
RAG-based query engine over transcripts.
```ts
const agent = new ContextAgent()
const result = await agent.query("What did W23 say about lead quality?", {
  clientFilter: ['client-uuid'],
  transcriptTypeFilter: ['discovery'],
  dateRange: { start, end }
})
// Returns: { answer, sources, confidence }
```

### ConfidenceScorer (`confidence-scorer.ts`)
20-criteria rubric for deal readiness scoring (0–100).
```ts
const scorer = new ConfidenceScorer()
const result = await scorer.calculateScore(dealId, transcripts)
// Returns: { overallScore, criteriaScores[], readinessForBuild, majorUnknowns }
```

### DigestGenerator (`digest-generator.ts`)
Weekly summaries per client using Claude.
```ts
await generateWeeklyDigest(clientId, weekStart)
// Returns: summary, keyPoints, actionItems, risks, progress, nextSteps
```

### ScopeCreepDetector (`scope-creep-detector.ts`)
Detects out-of-scope requests in new transcripts.
```ts
await detectScopeCreep(dealId)
// Returns: { overallRisk, alerts[], summary }
```

### VectorSearch (`vector-search.ts`)
Semantic search using OpenAI embeddings + pgvector.
- Similarity threshold: 0.7 (default)
- Falls back to keyword search when vectors unavailable
- Rate-limited batch embedding generation

---

## API Routes

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/ai/query` | AI context agent query |
| GET | `/api/clients/[id]/digest?week=0` | Weekly digest (0=current, -1=last) |
| GET | `/api/clients/[id]/scope-creep` | Scope creep detection |
| GET | `/api/deals/[id]/confidence` | Confidence scoring |
| GET | `/api/deals/[id]/digest` | Deal-level digest |

---

## Environment Variables

```bash
# Supabase (required)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
SUPABASE_PROJECT_ID=your-project-id

# AI (required for AI features)
ANTHROPIC_API_KEY=sk-ant-...    # Claude — analysis, generation, digests
OPENAI_API_KEY=sk-...           # Embeddings for vector search

# Integrations (optional)
FATHOM_API_KEY=...              # Transcript ingestion
SUPEROPS_API_KEY=...            # Hours tracking
SLACK_WEBHOOK_URL=...           # Notifications
```

---

## Development Conventions

### Component Patterns

- Server Components by default in `app/` — do async Supabase queries directly
- Add `'use client'` only when using hooks, event handlers, or browser APIs
- Use `@/lib/supabase/server` in RSC, `@/lib/supabase/client` in client components
- All new components: TypeScript strict, Tailwind classes, no inline styles

### Styling

- Tailwind utility classes throughout — no CSS modules, no styled-components
- shadcn/ui base components in `src/components/ui/` — extend, don't replace
- Color system uses CSS HSL variables (defined in `globals.css`)
- Dark sidebar gradient: `from-indigo-900 to-purple-900`
- Health status colors: green = on track, yellow = watch, red = at risk

### Type Safety

- Strict TypeScript — no `any`, no type assertions without justification
- Database types auto-generated from Supabase: `npm run db:types`
- Domain types in `src/types/index.ts`, DB types in `src/types/database.ts`
- `cn()` from `@/lib/utils` for conditional class merging

### Adding New Features

1. Define schema changes in `supabase/schema.sql` first
2. Run `npm run db:types` to regenerate types
3. Build the API route in `src/app/api/`
4. Build the UI component in `src/components/<feature>/`
5. Wire up in the relevant page under `src/app/(dashboard)/`

---

## Build Status (as of 2026-03-04)

### Phase 0: Data Foundation ✅ Complete
- Next.js 14 app with App Router + TypeScript strict mode
- Supabase integration (browser, server, admin clients)
- Authentication with middleware route protection
- Full database schema (12 tables, 2 views, 4 triggers, RLS policies)
- pgvector setup for embeddings

### Phase 1: Delivery Engine ✅ Mostly complete
- Delivery dashboard with health metrics (`v_delivery_health` view)
- Hours tracking display with progress bars
- Project timeline view
- Health badges (on_track / watch / at_risk)

### Phase 2: Pipeline Command Center ✅ Mostly complete
- Kanban board with drag-and-drop (8 pipeline stages)
- Deal cards, filters, and side panel
- Client list page with search and sort
- Client detail page with tabbed layout

### Phase 3: AI Context Agent ✅ Complete
- ContextAgent with vector search + keyword fallback
- `/api/ai/query` endpoint
- ClientQueryInterface chat component
- Source citations with confidence scores

### Phase 4: Proposal Builder ⚠️ Partial
- Database schema: `proposals` table ✅
- Key quote extraction and generation capability ✅
- Proposal builder UI: ❌ not yet built

### Phase 5: Technical SOW Builder ⚠️ Partial
- Database schema: `modules`, `scope_versions` tables ✅
- Scope versioning with change tracking ✅
- Module hours estimation and confidence ✅
- SOW builder UI: ❌ not yet built

---

## Design Principles

1. **30-second rule** — every view answers "what needs my attention?" immediately
2. **Confidence everywhere** — green/yellow/red badges on pipeline, client pages, modules
3. **No hunting** — tabs organize information; global search (cmd+k) finds anything
4. **Version control native** — scopes evolve; every change is tracked
5. **Intelligence assists, doesn't replace** — AI drafts, human approves

---

## Current Clients

**Active delivery:**
- W23 (Coco, Dean) — Lead generation
- Adam Hodson (Avery) — Tax operations
- Heritage (Foreman) — Project management
- JetHQ (Tristone) — Charter aviation

**In scoping:**
- VHC (Vera) — VA benefits enrollment
- Blue Mountain Loan — Voice loan intake
- Synergy One — Voice intake agent
- Canon (Randall) — Deal sourcing

**Churned:**
- Signal Group (Sally), BriefCatch (Sally)

---

## Reference Documents

| File | Purpose |
|------|---------|
| `docs/DATA_MODEL.md` | Full schema docs with ER relationships |
| `docs/ARCHITECTURE.md` | System design, data flows, security model |
| `docs/AI_FEATURES_SETUP.md` | AI setup, troubleshooting, performance tips |
| `docs/INTEGRATIONS.md` | Fathom, SuperOps, Claude API specs |
| `docs/REFERENCE_VHC_SCOPE.md` | Gold standard for technical SOW format |
| `supabase/schema.sql` | Authoritative database DDL |
