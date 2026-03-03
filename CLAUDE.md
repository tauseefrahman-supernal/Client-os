# Supernal Client OS

## Project Overview

Building an internal operating system for Supernal's client scoping and delivery operations. This replaces scattered Google Docs, spreadsheets, and tribal knowledge with one intelligent platform.

**Owner:** Tauseef (Field Engineering Lead)
**Stack:** Next.js 14 + Supabase + Claude API
**Deployment:** Vercel

## Core Problem

Supernal builds AI employees for clients. The scoping and delivery process currently suffers from:
- Scopes living in Google Docs, sheets, and people's heads
- Hours estimation at 50-60% confidence
- Feasibility misalignment discovered post-contract
- No technical accountability — Mason efficiency invisible
- Context scattered across Fathom transcripts, proposals, SOWs

## Two Engines Architecture

### 1. Delivery Engine (BUILD FIRST)
Real-time visibility into active projects:
- Project reports per client
- Transcript timeline (all Fathom calls mapped to clients)
- Hours vs scope tracking (SuperOps integration)
- Scope creep detection

### 2. Scoping Engine (BUILD SECOND)
Pre-sale to contract workflow:
- Pipeline kanban board
- Client detail pages
- Proposal builder
- Technical SOW builder with modules

### 3. AI Interaction Layer
Context agent that queries all transcripts and scopes:
- "What modules are similar between Adam Hodson and Heritage?"
- "What did W23 say about lead quality in Week 6?"
- "Which clients use Retell AI?"

## Implementation Phases

### Phase 0: Data Foundation (Week 1)
- [ ] Supabase project setup
- [ ] Database schema (see supabase/schema.sql)
- [ ] Fathom API integration — download all transcripts
- [ ] Map transcripts to clients
- [ ] Import master scoping spreadsheet
- [ ] SuperOps hours connection

### Phase 1: Delivery Engine (Weeks 2-3)
- [ ] Client delivery dashboard
- [ ] Transcript timeline view per client
- [ ] Hours tracking display
- [ ] Scope creep detection logic
- [ ] Weekly digest generator

### Phase 2: Pipeline Command Center (Weeks 4-5)
- [ ] Kanban pipeline board
- [ ] Client detail pages with tabs
- [ ] Deal status tracking
- [ ] Confidence scoring
- [ ] Search functionality

### Phase 3: AI Context Agent (Weeks 6-8)
- [ ] Vector embeddings for transcripts
- [ ] RAG pipeline with Claude
- [ ] Chat interface
- [ ] Cross-client insights
- [ ] Module similarity detection

### Phase 4: Proposal Builder (Weeks 9-10)
- [ ] Transcript → proposal draft
- [ ] Key quote extraction
- [ ] Module suggestions
- [ ] PDF export

### Phase 5: Technical SOW Builder (Weeks 11-13)
- [ ] Structured module editor
- [ ] Version control with diff
- [ ] Hours estimation helper
- [ ] Feasibility pack generator
- [ ] Juro export format

## Key Data Models

```
clients → deals → scope_versions → modules
                ↓
           transcripts
                ↓
          hours_entries
```

See `docs/DATA_MODEL.md` for full schema.

## Integrations

### Fathom API
- Fetch all transcripts for Supernal team
- Extract: title, date, participants, transcript text, action items
- Map to clients based on participant names or manual tagging

### SuperOps
- Pull hours entries per project
- Map to scope modules
- Track budget burn rate

### Claude API
- Context agent (RAG + chat)
- Proposal generation
- Summarization for weekly digests

## File Structure

```
supernal-client-os/
├── CLAUDE.md              # This file — project context
├── docs/
│   ├── ARCHITECTURE.md    # System design
│   ├── DATA_MODEL.md      # Database schema details
│   ├── IMPLEMENTATION_PLAN.md  # Phase-by-phase tasks
│   └── INTEGRATIONS.md    # API specs
├── supabase/
│   └── schema.sql         # Database DDL
├── src/
│   ├── app/               # Next.js app router
│   ├── components/        # React components
│   ├── lib/               # Utilities, API clients
│   └── types/             # TypeScript types
└── package.json
```

## Design Principles

1. **30-second rule**: Any view answers "what needs my attention?" immediately
2. **Confidence everywhere**: Green/yellow/red badges on pipeline, client pages, modules
3. **No hunting**: Tabs organize information; search finds anything
4. **Version control native**: Scopes evolve — track every change
5. **Intelligence assists, doesn't replace**: AI drafts, you approve

## Current Clients (from spreadsheet)

Active in delivery:
- W23 (Coco, Dean) — Lead generation
- Adam Hodson (Avery) — Tax operations
- Heritage (Foreman) — Project management
- JetHQ (Tristone) — Charter aviation

In scoping:
- VHC (Vera) — VA benefits enrollment
- Blue Mountain Loan — Voice loan intake
- Synergy One — Voice intake agent
- Canon (Randall) — Deal sourcing

Churned:
- Signal Group (Sally)
- BriefCatch (Sally)

## Commands

```bash
# Development
npm run dev          # Start dev server
npm run build        # Build for production

# Database
npx supabase db push # Push schema changes
npx supabase gen types typescript --local > src/types/database.ts

# Deployment
vercel               # Deploy to Vercel
```

## Environment Variables

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
ANTHROPIC_API_KEY=
FATHOM_API_KEY=
```

## Reference Documents

- VHC Internal Scope (Mason Reference) — Gold standard for technical SOW format
- Master Scoping Sheet — Current pipeline data
- supernal-client-os-preview.html — UI mockups and flow

## Notes for Claude Code

When building:
1. Start with Phase 0 — get data foundation working first
2. Use the schema in supabase/schema.sql as the source of truth
3. The UI mockups in the preview HTML show exactly what each screen should look like
4. Tauseef has Fathom API access — will provide credentials
5. Focus on delivery engine first since that's where immediate value is

Ask Tauseef for:
- Fathom API key
- SuperOps API access
- Supabase project URL (or create new)
- Master scoping spreadsheet export (CSV/JSON)
