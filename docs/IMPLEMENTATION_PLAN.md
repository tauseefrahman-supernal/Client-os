# Implementation Plan

## Phase 0: Data Foundation + Ingestion (Week 1)

### 0.1 Project Setup
- [ ] Create new Next.js 14 project with App Router
  ```bash
  npx create-next-app@latest supernal-client-os --typescript --tailwind --eslint --app --src-dir
  ```
- [ ] Install dependencies
  ```bash
  npm install @supabase/supabase-js @supabase/ssr
  npm install @anthropic-ai/sdk
  npm install lucide-react date-fns
  npm install -D @types/node
  ```
- [ ] Set up shadcn/ui
  ```bash
  npx shadcn-ui@latest init
  npx shadcn-ui@latest add button card input table tabs badge
  ```
- [ ] Create `.env.local` with required variables
- [ ] Set up project structure per ARCHITECTURE.md

### 0.2 Supabase Setup
- [ ] Create new Supabase project (or use existing)
- [ ] Run schema.sql in SQL Editor
- [ ] Enable pgvector extension
- [ ] Generate TypeScript types
  ```bash
  npx supabase gen types typescript --project-id YOUR_PROJECT_ID > src/types/database.ts
  ```
- [ ] Create Supabase client utilities
  - `src/lib/supabase/client.ts` — Browser client
  - `src/lib/supabase/server.ts` — Server client
  - `src/lib/supabase/admin.ts` — Service role client

### 0.3 Fathom API Integration
- [ ] Get Fathom API credentials from Tauseef
- [ ] Research Fathom API documentation
- [ ] Create Fathom client
  ```typescript
  // src/lib/fathom/client.ts
  - fetchRecordings(since?: Date): Recording[]
  - fetchTranscript(recordingId): Transcript
  - fetchActionItems(recordingId): ActionItem[]
  ```
- [ ] Create transcript ingestion service
  ```typescript
  // src/lib/fathom/sync.ts
  - syncAllTranscripts(): SyncResult
  - syncNewTranscripts(): SyncResult
  - mapToClient(transcript, clients): ClientMatch | null
  ```
- [ ] Run initial bulk import of all transcripts
- [ ] Log unmapped transcripts for manual review

### 0.4 Client Data Import
- [ ] Export Master Scoping Sheet to CSV/JSON
- [ ] Create import script
  ```typescript
  // scripts/import-spreadsheet.ts
  - parseClients(data): Client[]
  - parseDeals(data): Deal[]
  - importToSupabase(clients, deals): ImportResult
  ```
- [ ] Run import
- [ ] Verify data in Supabase dashboard

### 0.5 SuperOps Connection (Prep)
- [ ] Get SuperOps API credentials
- [ ] Research API documentation
- [ ] Create SuperOps client stub
  ```typescript
  // src/lib/superops/client.ts
  - fetchTimeEntries(projectId, since): TimeEntry[]
  ```
- [ ] Map SuperOps projects to deals

---

## Phase 1: Delivery Engine (Weeks 2-3)

### 1.1 Basic Layout & Navigation
- [ ] Create root layout with sidebar
  - Dashboard, Pipeline, Clients, Agent nav items
  - User avatar + settings
- [ ] Create loading and error states
- [ ] Implement ⌘K search command palette

### 1.2 Home Dashboard
- [ ] Build dashboard page `/app/(dashboard)/page.tsx`
- [ ] Stats cards component
  - Active pipeline value
  - Deals in scoping
  - Deals in delivery
  - Avg confidence
- [ ] "Needs Attention" list
  - Query deals with low confidence, stale, or blocked
  - Show top 5 with status badges
- [ ] "Recent Activity" feed
  - Query activity_log for recent changes
  - Show last 10 activities

### 1.3 Delivery Dashboard
- [ ] Create delivery page `/app/(dashboard)/delivery/page.tsx`
- [ ] Query `v_delivery_health` view
- [ ] Build delivery table component
  - Columns: Client, Employee, Phase, Progress, Hours, Status
  - Sort by health status
  - Filter by status
- [ ] Health status badges (On Track / Watch / At Risk)
- [ ] Hours burndown visualization
- [ ] Click row to expand client details

### 1.4 Client Delivery View
- [ ] Create client detail page `/app/(dashboard)/clients/[id]/page.tsx`
- [ ] Header component
  - Client name, employee, status badge
  - Quick actions (export, move status)
- [ ] Tabs: Overview | Scoping | Transcripts | Delivery | Activity
- [ ] Delivery tab content:
  - Module progress bars (hours used / scoped)
  - Hours timeline chart
  - Scope creep items list

### 1.5 Transcript Timeline
- [ ] Build transcript timeline component
- [ ] Query transcripts for client, ordered by date
- [ ] Display cards with:
  - Title, date, duration
  - Participants
  - Summary (first 2 lines)
  - Action items count
- [ ] Click to expand full transcript
- [ ] Search within client's transcripts

### 1.6 Scope Creep Detection
- [ ] Create change request display component
- [ ] List pending creep items
- [ ] Action buttons: Accept | Defer | Decline
- [ ] Hours impact display
- [ ] Source link (to transcript if auto-detected)

### 1.7 SuperOps Hours Sync
- [ ] Complete SuperOps API integration
- [ ] Create sync job (manual trigger for now)
- [ ] Map hours to deals
- [ ] Display hours in delivery views
- [ ] Calculate burn rate alerts

### 1.8 Weekly Digest Generator
- [ ] Create digest generation API route
- [ ] Template for weekly summary
  - What happened this week
  - Hours used
  - Blockers/risks
  - Next week priorities
- [ ] Store in weekly_digests table
- [ ] "Generate Digest" button on client page
- [ ] (Later) Slack integration to send

---

## Phase 2: Pipeline Command Center (Weeks 4-5)

### 2.1 Pipeline Kanban Board
- [ ] Create pipeline page `/app/(dashboard)/pipeline/page.tsx`
- [ ] Query `v_deal_summary` view
- [ ] Build kanban board component
  - Columns for each status
  - Drag-and-drop between columns
- [ ] Deal cards showing:
  - Client name, employee
  - Deal size, value
  - Confidence badge
  - Days in stage
  - Alert badges (blocked, at risk)
- [ ] Filters: status, size, confidence

### 2.2 Deal Side Panel
- [ ] Slide-out panel when clicking deal card
- [ ] Show deal details
- [ ] Quick edit fields
- [ ] Links to full client page

### 2.3 Client Detail Enhancements
- [ ] Overview tab content:
  - Current scope summary
  - Scoping checklist progress
  - Quick info sidebar
  - Platforms list
  - Scope version history
- [ ] Scoping tab content:
  - Checklist items (from questions appendix)
  - Mark as answered
  - Confidence auto-calculation

### 2.4 Search & Filters
- [ ] Global search component
- [ ] Search across clients, deals, transcripts
- [ ] Full-text search on transcripts
- [ ] Filter panel for pipeline/clients

### 2.5 Confidence Scoring
- [ ] Calculate confidence from scoping checklist
- [ ] Module-level confidence inputs
- [ ] Aggregate to deal-level score
- [ ] Visual badges throughout UI

### 2.6 Activity Feed
- [ ] Activity tab on client page
- [ ] Query activity_log for entity
- [ ] Display timeline of changes
- [ ] Who changed what, when

---

## Phase 3: AI Context Agent (Weeks 6-8)

### 3.1 Vector Embeddings Pipeline
- [ ] Create embedding generation service
  ```typescript
  // src/lib/ai/embeddings.ts
  - chunkText(text, maxTokens): string[]
  - generateEmbedding(text): number[]
  - processTranscript(transcript): void
  ```
- [ ] Use OpenAI text-embedding-3-small (or Anthropic if available)
- [ ] Process all existing transcripts
- [ ] Trigger on new transcript import

### 3.2 RAG Pipeline
- [ ] Create RAG service
  ```typescript
  // src/lib/ai/rag.ts
  - searchSimilarChunks(query, limit): Chunk[]
  - buildContext(chunks): string
  - queryWithContext(question, context): Response
  ```
- [ ] Use `search_transcripts` Supabase function
- [ ] Format chunks with source attribution

### 3.3 Context Agent
- [ ] Create agent service
  ```typescript
  // src/lib/ai/agent.ts
  - processQuery(question, options): AgentResponse
  - detectIntent(question): Intent
  - formatResponse(answer, sources): FormattedResponse
  ```
- [ ] System prompt for agent behavior
- [ ] Handle different query types:
  - Client context questions
  - Scope comparisons
  - Pattern detection
  - Historical decisions

### 3.4 Chat Interface
- [ ] Create agent page `/app/(dashboard)/agent/page.tsx`
- [ ] Build chat interface component
  - Message history
  - Input with send button
  - Loading states
- [ ] Message bubbles with:
  - User questions
  - Agent responses
  - Source citations
- [ ] Suggested questions

### 3.5 Module Similarity Detection
- [ ] Create similarity service
  ```typescript
  // src/lib/ai/similarity.ts
  - findSimilarModules(module): SimilarModule[]
  - compareScopes(scopeA, scopeB): Comparison
  ```
- [ ] Display similar modules in SOW builder
- [ ] "Clients using this pattern" insights

### 3.6 Cross-Client Insights
- [ ] Aggregate queries
  - "Which clients use [platform]?"
  - "What's avg hours for [module type]?"
- [ ] Dashboard widget for insights

---

## Phase 4: Proposal Builder (Weeks 9-10)

### 4.1 Proposal Generation
- [ ] Create proposal generator
  ```typescript
  // src/lib/ai/proposals.ts
  - extractProblem(transcript): string
  - extractSolution(transcript): string
  - extractROI(transcript): string
  - suggestModules(transcript): Module[]
  - extractQuotes(transcript): Quote[]
  - generateDraft(transcript): ProposalDraft
  ```
- [ ] Prompt engineering for extraction

### 4.2 Proposal Editor
- [ ] Create proposal page `/app/(dashboard)/deals/[id]/proposal/page.tsx`
- [ ] Rich text editor for proposal content
- [ ] Sections:
  - Problem statement (editable)
  - Proposed solution (editable)
  - ROI statement (editable)
  - Suggested modules (checkboxes)
  - Key quotes (with timestamps)
- [ ] "Regenerate" button per section

### 4.3 Proposal Workflow
- [ ] Draft → Approved → Sent status flow
- [ ] Version history
- [ ] Approval flow (optional)

### 4.4 PDF Export
- [ ] Create PDF template
- [ ] Export button
- [ ] Download or save to Supabase Storage
- [ ] Email/share options

---

## Phase 5: Technical SOW Builder (Weeks 11-13)

### 5.1 SOW Editor Page
- [ ] Create SOW page `/app/(dashboard)/deals/[id]/scope/page.tsx`
- [ ] Left sidebar: module list
- [ ] Main area: module editor
- [ ] Right sidebar: similar modules

### 5.2 Module Editor
- [ ] Structured form for module fields:
  - Name, number
  - Objective, outcome
  - Platforms (tags)
  - Triggers (list)
  - Data points (list)
  - Automation logic (structured steps)
  - Discovery questions
  - Hours estimate + confidence
- [ ] Auto-save on changes
- [ ] Validation

### 5.3 Version Control
- [ ] Create new version on publish
- [ ] Version history list
- [ ] Diff view between versions
- [ ] Restore from previous version

### 5.4 Hours Estimation Helper
- [ ] Show similar modules with hours
- [ ] Confidence band input (range)
- [ ] Auto-sum total hours
- [ ] Budget comparison

### 5.5 Feasibility Pack Generator
- [ ] One-click export for engineering review
- [ ] Template:
  - Problem summary
  - Solution approach
  - Platform requirements
  - Integration points
  - Risks & unknowns
  - Hours range
  - Questions for engineering
- [ ] PDF or Markdown output

### 5.6 Export Options
- [ ] Markdown export (for Juro)
- [ ] PDF export (client-facing)
- [ ] Internal doc (with hours)

---

## Ongoing: Polish & Iteration

### Testing
- [ ] Unit tests for core services
- [ ] Integration tests for API routes
- [ ] E2E tests for critical flows

### Performance
- [ ] Optimize database queries
- [ ] Add caching where needed
- [ ] Monitor and improve

### Documentation
- [ ] User guide
- [ ] API documentation
- [ ] Deployment guide

### Deployment
- [ ] Set up Vercel project
- [ ] Configure environment variables
- [ ] Set up CI/CD
- [ ] Domain configuration
