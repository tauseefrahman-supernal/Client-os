-- Supernal Client OS Database Schema
-- Run this in Supabase SQL Editor or via migrations

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- ============================================
-- ENUMS
-- ============================================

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

-- ============================================
-- CORE TABLES
-- ============================================

-- Clients
CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  short_name TEXT,
  domain TEXT,
  website TEXT,
  primary_contact_name TEXT,
  primary_contact_email TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Deals
CREATE TABLE deals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  employee_name TEXT,
  employee_role TEXT,
  status deal_status DEFAULT 'proposal',
  deal_type deal_type DEFAULT 'custom',
  deal_size deal_size,
  contract_value INTEGER,
  confidence_score INTEGER CHECK (confidence_score >= 0 AND confidence_score <= 100),
  ae_owner TEXT,
  pm_owner TEXT,
  mason_owner TEXT,
  start_date DATE,
  target_completion DATE,
  actual_completion DATE,
  churn_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Scope Versions
CREATE TABLE scope_versions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  status scope_status DEFAULT 'draft',
  total_hours INTEGER DEFAULT 0,
  confidence_score INTEGER CHECK (confidence_score >= 0 AND confidence_score <= 100),
  change_notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(deal_id, version_number)
);

-- Modules
CREATE TABLE modules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  scope_version_id UUID NOT NULL REFERENCES scope_versions(id) ON DELETE CASCADE,
  module_number TEXT NOT NULL,
  name TEXT NOT NULL,
  objective TEXT,
  outcome TEXT,
  platforms TEXT[],
  triggers JSONB DEFAULT '[]',
  data_points JSONB DEFAULT '[]',
  automation_logic JSONB DEFAULT '[]',
  discovery_questions TEXT[],
  implementation_notes TEXT,
  hours_estimate INTEGER DEFAULT 0,
  hours_confidence confidence_level DEFAULT 'medium',
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Transcripts
CREATE TABLE transcripts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  deal_id UUID REFERENCES deals(id) ON DELETE SET NULL,
  fathom_id TEXT UNIQUE,
  title TEXT,
  meeting_date TIMESTAMPTZ,
  duration_minutes INTEGER,
  participants TEXT[],
  full_text TEXT,
  summary TEXT,
  action_items JSONB DEFAULT '[]',
  client_match_confidence INTEGER,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Transcript Chunks (for RAG)
CREATE TABLE transcript_chunks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transcript_id UUID NOT NULL REFERENCES transcripts(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  embedding vector(1536),
  start_timestamp TEXT,
  speaker TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Hours Entries
CREATE TABLE hours_entries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  module_id UUID REFERENCES modules(id) ON DELETE SET NULL,
  superops_id TEXT UNIQUE,
  date DATE NOT NULL,
  hours DECIMAL(4,2) NOT NULL,
  description TEXT,
  worker_name TEXT,
  billable BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Change Requests (Scope Creep)
CREATE TABLE change_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  transcript_id UUID REFERENCES transcripts(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  source change_request_source DEFAULT 'manual',
  status change_request_status DEFAULT 'pending',
  hours_impact INTEGER,
  detected_at TIMESTAMPTZ DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  resolved_by UUID REFERENCES auth.users(id),
  resolution_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Proposals
CREATE TABLE proposals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  transcript_id UUID REFERENCES transcripts(id) ON DELETE SET NULL,
  version_number INTEGER DEFAULT 1,
  status proposal_status DEFAULT 'draft',
  problem_statement TEXT,
  proposed_solution TEXT,
  roi_statement TEXT,
  suggested_modules JSONB DEFAULT '[]',
  key_quotes JSONB DEFAULT '[]',
  full_content TEXT,
  created_by UUID REFERENCES auth.users(id),
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- SUPPORTING TABLES
-- ============================================

-- Activity Log
CREATE TABLE activity_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  action TEXT NOT NULL,
  changes JSONB,
  user_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Notifications
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  link TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Weekly Digests
CREATE TABLE weekly_digests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  week_start DATE NOT NULL,
  content JSONB,
  html_content TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(deal_id, week_start)
);

-- ============================================
-- INDEXES
-- ============================================

-- Foreign key indexes
CREATE INDEX idx_deals_client_id ON deals(client_id);
CREATE INDEX idx_scope_versions_deal_id ON scope_versions(deal_id);
CREATE INDEX idx_modules_scope_version_id ON modules(scope_version_id);
CREATE INDEX idx_transcripts_deal_id ON transcripts(deal_id);
CREATE INDEX idx_hours_entries_deal_id ON hours_entries(deal_id);
CREATE INDEX idx_hours_entries_module_id ON hours_entries(module_id);
CREATE INDEX idx_change_requests_deal_id ON change_requests(deal_id);
CREATE INDEX idx_proposals_deal_id ON proposals(deal_id);
CREATE INDEX idx_activity_log_entity ON activity_log(entity_type, entity_id);
CREATE INDEX idx_notifications_user_id ON notifications(user_id);

-- Query optimization indexes
CREATE INDEX idx_deals_status ON deals(status);
CREATE INDEX idx_transcripts_meeting_date ON transcripts(meeting_date DESC);
CREATE INDEX idx_hours_entries_date ON hours_entries(date DESC);
CREATE INDEX idx_change_requests_status ON change_requests(status);
CREATE INDEX idx_notifications_unread ON notifications(user_id) WHERE read_at IS NULL;

-- Vector search index (HNSW for better performance)
CREATE INDEX idx_transcript_chunks_embedding ON transcript_chunks 
USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- Full-text search index
CREATE INDEX idx_transcripts_fts ON transcripts 
USING gin(to_tsvector('english', COALESCE(title, '') || ' ' || COALESCE(full_text, '')));

-- ============================================
-- TRIGGERS
-- ============================================

-- Auto-update updated_at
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

CREATE TRIGGER modules_updated_at
  BEFORE UPDATE ON modules
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Auto-increment scope version number
CREATE OR REPLACE FUNCTION set_scope_version_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.version_number IS NULL THEN
    SELECT COALESCE(MAX(version_number), 0) + 1
    INTO NEW.version_number
    FROM scope_versions
    WHERE deal_id = NEW.deal_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER scope_versions_set_number
  BEFORE INSERT ON scope_versions
  FOR EACH ROW EXECUTE FUNCTION set_scope_version_number();

-- Update scope total hours when modules change
CREATE OR REPLACE FUNCTION update_scope_total_hours()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE scope_versions
  SET total_hours = (
    SELECT COALESCE(SUM(hours_estimate), 0)
    FROM modules
    WHERE scope_version_id = COALESCE(NEW.scope_version_id, OLD.scope_version_id)
  )
  WHERE id = COALESCE(NEW.scope_version_id, OLD.scope_version_id);
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER modules_update_total
  AFTER INSERT OR UPDATE OR DELETE ON modules
  FOR EACH ROW EXECUTE FUNCTION update_scope_total_hours();

-- ============================================
-- VIEWS
-- ============================================

-- Deal summary for pipeline
CREATE VIEW v_deal_summary AS
SELECT 
  d.id,
  d.client_id,
  c.name as client_name,
  c.short_name as client_short_name,
  d.employee_name,
  d.employee_role,
  d.status,
  d.deal_type,
  d.deal_size,
  d.contract_value,
  d.confidence_score,
  d.ae_owner,
  d.pm_owner,
  d.mason_owner,
  d.start_date,
  d.target_completion,
  d.created_at,
  d.updated_at,
  sv.id as current_scope_id,
  sv.version_number as current_scope_version,
  sv.total_hours as scoped_hours,
  COALESCE(h.total_hours_used, 0) as hours_used,
  COALESCE(t.transcript_count, 0) as transcript_count,
  COALESCE(cr.pending_count, 0) as pending_creep_items,
  t.last_meeting_date,
  EXTRACT(DAY FROM NOW() - d.updated_at)::INTEGER as days_in_stage
FROM deals d
LEFT JOIN clients c ON d.client_id = c.id
LEFT JOIN LATERAL (
  SELECT id, version_number, total_hours
  FROM scope_versions
  WHERE deal_id = d.id AND status = 'published'
  ORDER BY version_number DESC
  LIMIT 1
) sv ON true
LEFT JOIN LATERAL (
  SELECT SUM(hours) as total_hours_used
  FROM hours_entries
  WHERE deal_id = d.id
) h ON true
LEFT JOIN LATERAL (
  SELECT COUNT(*) as transcript_count, MAX(meeting_date) as last_meeting_date
  FROM transcripts
  WHERE deal_id = d.id
) t ON true
LEFT JOIN LATERAL (
  SELECT COUNT(*) as pending_count
  FROM change_requests
  WHERE deal_id = d.id AND status = 'pending'
) cr ON true;

-- Delivery health dashboard
CREATE VIEW v_delivery_health AS
SELECT 
  d.id as deal_id,
  c.name as client_name,
  c.short_name as client_short_name,
  d.employee_name,
  d.employee_role,
  d.status,
  d.pm_owner,
  d.mason_owner,
  d.start_date,
  d.target_completion,
  sv.total_hours as scoped_hours,
  COALESCE(h.total_hours, 0) as hours_used,
  CASE 
    WHEN sv.total_hours > 0 
    THEN ROUND(COALESCE(h.total_hours, 0) / sv.total_hours * 100, 1)
    ELSE 0 
  END as hours_percent,
  COALESCE(cr.pending_count, 0) as pending_creep_items,
  t.last_meeting_date,
  t.days_since_meeting,
  CASE 
    WHEN sv.total_hours > 0 AND COALESCE(h.total_hours, 0) > sv.total_hours * 0.9 THEN 'at_risk'
    WHEN COALESCE(cr.pending_count, 0) > 2 THEN 'watch'
    WHEN t.days_since_meeting > 14 THEN 'watch'
    ELSE 'on_track'
  END as health_status
FROM deals d
JOIN clients c ON d.client_id = c.id
LEFT JOIN LATERAL (
  SELECT total_hours
  FROM scope_versions
  WHERE deal_id = d.id AND status = 'published'
  ORDER BY version_number DESC
  LIMIT 1
) sv ON true
LEFT JOIN LATERAL (
  SELECT SUM(hours) as total_hours
  FROM hours_entries
  WHERE deal_id = d.id
) h ON true
LEFT JOIN LATERAL (
  SELECT COUNT(*) as pending_count
  FROM change_requests
  WHERE deal_id = d.id AND status = 'pending'
) cr ON true
LEFT JOIN LATERAL (
  SELECT 
    MAX(meeting_date) as last_meeting_date,
    EXTRACT(DAY FROM NOW() - MAX(meeting_date))::INTEGER as days_since_meeting
  FROM transcripts
  WHERE deal_id = d.id
) t ON true
WHERE d.status IN ('discovery', 'build', 'testing', 'hypercare');

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

-- Enable RLS on all tables
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE scope_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE transcript_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE hours_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE change_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE weekly_digests ENABLE ROW LEVEL SECURITY;

-- Simple policy: all authenticated users can read and write
-- (adjust based on your team structure)

CREATE POLICY "Authenticated users can read" ON clients
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert" ON clients
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update" ON clients
  FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can read" ON deals
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert" ON deals
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update" ON deals
  FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can read" ON scope_versions
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert" ON scope_versions
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update" ON scope_versions
  FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can read" ON modules
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert" ON modules
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update" ON modules
  FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Authenticated users can delete" ON modules
  FOR DELETE TO authenticated USING (true);

CREATE POLICY "Authenticated users can read" ON transcripts
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert" ON transcripts
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update" ON transcripts
  FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can read" ON transcript_chunks
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert" ON transcript_chunks
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Authenticated users can read" ON hours_entries
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert" ON hours_entries
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update" ON hours_entries
  FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can read" ON change_requests
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert" ON change_requests
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update" ON change_requests
  FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can read" ON proposals
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert" ON proposals
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update" ON proposals
  FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can read" ON activity_log
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert" ON activity_log
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Users can read own notifications" ON notifications
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "System can insert notifications" ON notifications
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Users can update own notifications" ON notifications
  FOR UPDATE TO authenticated USING (user_id = auth.uid());

CREATE POLICY "Authenticated users can read" ON weekly_digests
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert" ON weekly_digests
  FOR INSERT TO authenticated WITH CHECK (true);

-- ============================================
-- FUNCTIONS FOR VECTOR SEARCH
-- ============================================

-- Semantic search across transcript chunks
CREATE OR REPLACE FUNCTION search_transcripts(
  query_embedding vector(1536),
  match_threshold float DEFAULT 0.7,
  match_count int DEFAULT 10,
  filter_deal_id uuid DEFAULT NULL
)
RETURNS TABLE (
  chunk_id uuid,
  transcript_id uuid,
  transcript_title text,
  deal_id uuid,
  content text,
  similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    tc.id as chunk_id,
    tc.transcript_id,
    t.title as transcript_title,
    t.deal_id,
    tc.content,
    1 - (tc.embedding <=> query_embedding) as similarity
  FROM transcript_chunks tc
  JOIN transcripts t ON tc.transcript_id = t.id
  WHERE 
    1 - (tc.embedding <=> query_embedding) > match_threshold
    AND (filter_deal_id IS NULL OR t.deal_id = filter_deal_id)
  ORDER BY tc.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;
