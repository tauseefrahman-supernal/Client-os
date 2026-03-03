# Data Model

## Entity Relationship Overview

```
┌─────────────┐     ┌─────────────┐     ┌─────────────────┐     ┌─────────────┐
│   clients   │────<│    deals    │────<│  scope_versions │────<│   modules   │
└─────────────┘     └─────────────┘     └─────────────────┘     └─────────────┘
                          │
                          │
        ┌─────────────────┼─────────────────┐
        │                 │                 │
        ▼                 ▼                 ▼
┌─────────────┐   ┌─────────────┐   ┌─────────────────┐
│ transcripts │   │hours_entries│   │change_requests  │
└─────────────┘   └─────────────┘   └─────────────────┘
        │
        ▼
┌─────────────────┐
│transcript_chunks│
└─────────────────┘
```

## Core Tables

### clients

The company/organization we're building for.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| name | text | Company name (e.g., "Veterans Home Care") |
| short_name | text | Abbreviation (e.g., "VHC") |
| domain | text | Industry/vertical (e.g., "Healthcare / VA Benefits") |
| website | text | Company website |
| primary_contact_name | text | Main point of contact |
| primary_contact_email | text | Contact email |
| notes | text | General notes |
| created_at | timestamptz | Record creation |
| updated_at | timestamptz | Last update |

### deals

A specific engagement/project with a client. One client can have multiple deals.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| client_id | uuid | FK to clients |
| employee_name | text | AI employee name (e.g., "Vera") |
| employee_role | text | Role description (e.g., "Enrollment Advocate") |
| status | enum | Pipeline stage |
| deal_type | enum | 'persona' or 'custom' |
| deal_size | enum | 'S' ($48K), 'M' ($100K), 'L' ($200K+) |
| contract_value | integer | Actual contract value in dollars |
| confidence_score | integer | 0-100 scope confidence |
| ae_owner | text | Account executive name |
| pm_owner | text | Project manager name |
| mason_owner | text | Mason engineer name |
| start_date | date | Project start (if contracted) |
| target_completion | date | Target end date |
| actual_completion | date | Actual completion date |
| churn_reason | text | Why churned (if applicable) |
| created_at | timestamptz | Record creation |
| updated_at | timestamptz | Last update |

**Status enum values:**
- `proposal` — Initial proposal stage
- `feasibility` — Engineering feasibility review
- `technical_sow` — Building technical SOW
- `contracted` — Signed, waiting to start
- `discovery` — Active: discovery phase
- `build` — Active: build phase
- `testing` — Active: testing phase
- `hypercare` — Active: post-launch support
- `maintenance` — Ongoing maintenance
- `complete` — Project finished
- `churned` — Client churned

### scope_versions

Versioned scope documents for a deal. Each edit creates new version.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| deal_id | uuid | FK to deals |
| version_number | integer | Auto-incrementing per deal |
| status | enum | 'draft' or 'published' |
| total_hours | integer | Sum of module hours |
| confidence_score | integer | Calculated from modules |
| change_notes | text | What changed in this version |
| created_by | uuid | FK to auth.users |
| published_at | timestamptz | When published (null if draft) |
| created_at | timestamptz | Record creation |

### modules

Individual scope modules within a version. Based on VHC format.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| scope_version_id | uuid | FK to scope_versions |
| module_number | text | e.g., "3.1", "3.2" |
| name | text | Module name |
| objective | text | What this achieves |
| outcome | text | Measurable result |
| platforms | text[] | Array of platforms used |
| triggers | jsonb | Array of trigger definitions |
| data_points | jsonb | Array of data points captured |
| automation_logic | jsonb | Structured automation steps |
| discovery_questions | text[] | Questions for Mason |
| implementation_notes | text | Technical notes |
| hours_estimate | integer | Scoped hours |
| hours_confidence | enum | 'high', 'medium', 'low' |
| sort_order | integer | Display order |
| created_at | timestamptz | Record creation |
| updated_at | timestamptz | Last update |

### transcripts

Meeting transcripts from Fathom, mapped to deals.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| deal_id | uuid | FK to deals (nullable for unmapped) |
| fathom_id | text | Fathom's unique ID |
| title | text | Meeting title |
| meeting_date | timestamptz | When meeting occurred |
| duration_minutes | integer | Meeting length |
| participants | text[] | List of participants |
| full_text | text | Complete transcript text |
| summary | text | AI-generated summary |
| action_items | jsonb | Extracted action items |
| client_match_confidence | integer | How confident in client mapping |
| processed_at | timestamptz | When AI processing completed |
| created_at | timestamptz | Record creation |

### transcript_chunks

Chunked transcript text with vector embeddings for RAG.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| transcript_id | uuid | FK to transcripts |
| chunk_index | integer | Order within transcript |
| content | text | Chunk text (~500 tokens) |
| embedding | vector(1536) | OpenAI embedding vector |
| start_timestamp | text | Timestamp in transcript |
| speaker | text | Who said this chunk |
| created_at | timestamptz | Record creation |

### hours_entries

Time entries from SuperOps, mapped to scope modules.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| deal_id | uuid | FK to deals |
| module_id | uuid | FK to modules (nullable) |
| superops_id | text | SuperOps unique ID |
| date | date | Work date |
| hours | decimal(4,2) | Hours worked |
| description | text | Work description |
| worker_name | text | Who logged hours |
| billable | boolean | Is this billable |
| created_at | timestamptz | Record creation |

### change_requests

Scope creep items detected from transcripts or manually added.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| deal_id | uuid | FK to deals |
| transcript_id | uuid | FK to transcripts (if auto-detected) |
| title | text | Brief description |
| description | text | Full details |
| source | enum | 'transcript', 'manual', 'email' |
| status | enum | 'pending', 'accepted', 'deferred', 'declined' |
| hours_impact | integer | Estimated additional hours |
| detected_at | timestamptz | When identified |
| resolved_at | timestamptz | When decision made |
| resolved_by | uuid | FK to auth.users |
| resolution_notes | text | Why accepted/declined |
| created_at | timestamptz | Record creation |

### proposals

AI-generated proposal drafts.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| deal_id | uuid | FK to deals |
| transcript_id | uuid | Source transcript (if any) |
| version_number | integer | Draft version |
| status | enum | 'draft', 'approved', 'sent' |
| problem_statement | text | Extracted problem |
| proposed_solution | text | High-level solution |
| roi_statement | text | Business case |
| suggested_modules | jsonb | AI-suggested modules |
| key_quotes | jsonb | Extracted quotes with timestamps |
| full_content | text | Complete proposal text |
| created_by | uuid | FK to auth.users |
| approved_by | uuid | FK to auth.users |
| approved_at | timestamptz | When approved |
| created_at | timestamptz | Record creation |

## Supporting Tables

### activity_log

Audit trail of all changes.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| entity_type | text | 'client', 'deal', 'scope', etc. |
| entity_id | uuid | FK to entity |
| action | text | 'created', 'updated', 'deleted' |
| changes | jsonb | What changed (old/new values) |
| user_id | uuid | FK to auth.users |
| created_at | timestamptz | When action occurred |

### notifications

In-app notifications for team.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | FK to auth.users |
| type | text | Notification type |
| title | text | Notification title |
| body | text | Notification content |
| link | text | URL to relevant page |
| read_at | timestamptz | When read (null if unread) |
| created_at | timestamptz | When created |

### weekly_digests

Generated weekly reports.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| deal_id | uuid | FK to deals |
| week_start | date | Monday of the week |
| content | jsonb | Structured digest data |
| html_content | text | Rendered HTML |
| sent_at | timestamptz | When sent to Slack |
| created_at | timestamptz | When generated |

## Indexes

```sql
-- Performance indexes
CREATE INDEX idx_deals_client_id ON deals(client_id);
CREATE INDEX idx_deals_status ON deals(status);
CREATE INDEX idx_scope_versions_deal_id ON scope_versions(deal_id);
CREATE INDEX idx_modules_scope_version_id ON modules(scope_version_id);
CREATE INDEX idx_transcripts_deal_id ON transcripts(deal_id);
CREATE INDEX idx_transcripts_meeting_date ON transcripts(meeting_date DESC);
CREATE INDEX idx_hours_entries_deal_id ON hours_entries(deal_id);
CREATE INDEX idx_hours_entries_date ON hours_entries(date DESC);
CREATE INDEX idx_change_requests_deal_id ON change_requests(deal_id);
CREATE INDEX idx_change_requests_status ON change_requests(status);

-- Vector index for semantic search
CREATE INDEX idx_transcript_chunks_embedding ON transcript_chunks 
USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- Full-text search
CREATE INDEX idx_transcripts_full_text ON transcripts 
USING gin(to_tsvector('english', full_text));
```

## Views

### v_deal_summary

Aggregated deal view for pipeline display.

```sql
CREATE VIEW v_deal_summary AS
SELECT 
  d.*,
  c.name as client_name,
  c.short_name as client_short_name,
  sv.total_hours as scoped_hours,
  sv.version_number as current_scope_version,
  COALESCE(SUM(he.hours), 0) as hours_used,
  COUNT(DISTINCT t.id) as transcript_count,
  COUNT(DISTINCT cr.id) FILTER (WHERE cr.status = 'pending') as pending_creep_items
FROM deals d
LEFT JOIN clients c ON d.client_id = c.id
LEFT JOIN scope_versions sv ON sv.deal_id = d.id AND sv.status = 'published'
LEFT JOIN hours_entries he ON he.deal_id = d.id
LEFT JOIN transcripts t ON t.deal_id = d.id
LEFT JOIN change_requests cr ON cr.deal_id = d.id
GROUP BY d.id, c.id, sv.id;
```

### v_delivery_health

Delivery dashboard metrics.

```sql
CREATE VIEW v_delivery_health AS
SELECT 
  d.id as deal_id,
  c.name as client_name,
  d.employee_name,
  d.status,
  sv.total_hours as scoped_hours,
  COALESCE(SUM(he.hours), 0) as hours_used,
  ROUND(COALESCE(SUM(he.hours), 0) / NULLIF(sv.total_hours, 0) * 100, 1) as hours_percent,
  COUNT(cr.id) FILTER (WHERE cr.status = 'pending') as pending_creep,
  MAX(t.meeting_date) as last_meeting,
  d.target_completion,
  CASE 
    WHEN COALESCE(SUM(he.hours), 0) > sv.total_hours * 0.9 THEN 'at_risk'
    WHEN COUNT(cr.id) FILTER (WHERE cr.status = 'pending') > 2 THEN 'watch'
    ELSE 'on_track'
  END as health_status
FROM deals d
JOIN clients c ON d.client_id = c.id
LEFT JOIN scope_versions sv ON sv.deal_id = d.id AND sv.status = 'published'
LEFT JOIN hours_entries he ON he.deal_id = d.id
LEFT JOIN change_requests cr ON cr.deal_id = d.id
LEFT JOIN transcripts t ON t.deal_id = d.id
WHERE d.status IN ('discovery', 'build', 'testing', 'hypercare')
GROUP BY d.id, c.id, sv.id;
```

## Enums

```sql
CREATE TYPE deal_status AS ENUM (
  'proposal',
  'feasibility', 
  'technical_sow',
  'contracted',
  'discovery',
  'build',
  'testing',
  'hypercare',
  'maintenance',
  'complete',
  'churned'
);

CREATE TYPE deal_type AS ENUM ('persona', 'custom');

CREATE TYPE deal_size AS ENUM ('S', 'M', 'L');

CREATE TYPE scope_status AS ENUM ('draft', 'published');

CREATE TYPE confidence_level AS ENUM ('high', 'medium', 'low');

CREATE TYPE change_request_status AS ENUM ('pending', 'accepted', 'deferred', 'declined');

CREATE TYPE change_request_source AS ENUM ('transcript', 'manual', 'email');

CREATE TYPE proposal_status AS ENUM ('draft', 'approved', 'sent');
```

## Triggers

### Auto-update timestamps

```sql
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER clients_updated_at
  BEFORE UPDATE ON clients
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER deals_updated_at
  BEFORE UPDATE ON deals
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
```

### Auto-increment scope version

```sql
CREATE OR REPLACE FUNCTION set_scope_version_number()
RETURNS TRIGGER AS $$
BEGIN
  SELECT COALESCE(MAX(version_number), 0) + 1
  INTO NEW.version_number
  FROM scope_versions
  WHERE deal_id = NEW.deal_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER scope_versions_set_number
  BEFORE INSERT ON scope_versions
  FOR EACH ROW EXECUTE FUNCTION set_scope_version_number();
```

### Log activity

```sql
CREATE OR REPLACE FUNCTION log_activity()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO activity_log (entity_type, entity_id, action, changes, user_id)
  VALUES (
    TG_TABLE_NAME,
    COALESCE(NEW.id, OLD.id),
    TG_OP,
    CASE 
      WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD)
      WHEN TG_OP = 'UPDATE' THEN jsonb_build_object('old', to_jsonb(OLD), 'new', to_jsonb(NEW))
      ELSE to_jsonb(NEW)
    END,
    auth.uid()
  );
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;
```
