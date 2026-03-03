// Auto-generated types - run `npm run db:types` to regenerate from Supabase
// This is a starter file - will be overwritten by Supabase CLI

export type DealStatus = 
  | 'proposal'
  | 'feasibility'
  | 'technical_sow'
  | 'contracted'
  | 'discovery'
  | 'build'
  | 'testing'
  | 'hypercare'
  | 'maintenance'
  | 'complete'
  | 'churned';

export type DealType = 'persona' | 'custom';

export type DealSize = 'S' | 'M' | 'L';

export type ScopeStatus = 'draft' | 'published';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type ChangeRequestStatus = 'pending' | 'accepted' | 'deferred' | 'declined';

export type ChangeRequestSource = 'transcript' | 'manual' | 'email';

export type ProposalStatus = 'draft' | 'approved' | 'sent';

// Core types

export interface Client {
  id: string;
  name: string;
  short_name: string | null;
  domain: string | null;
  website: string | null;
  primary_contact_name: string | null;
  primary_contact_email: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Deal {
  id: string;
  client_id: string;
  employee_name: string | null;
  employee_role: string | null;
  status: DealStatus;
  deal_type: DealType;
  deal_size: DealSize | null;
  contract_value: number | null;
  confidence_score: number | null;
  ae_owner: string | null;
  pm_owner: string | null;
  mason_owner: string | null;
  start_date: string | null;
  target_completion: string | null;
  actual_completion: string | null;
  churn_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface ScopeVersion {
  id: string;
  deal_id: string;
  version_number: number;
  status: ScopeStatus;
  total_hours: number;
  confidence_score: number | null;
  change_notes: string | null;
  created_by: string | null;
  published_at: string | null;
  created_at: string;
}

export interface Module {
  id: string;
  scope_version_id: string;
  module_number: string;
  name: string;
  objective: string | null;
  outcome: string | null;
  platforms: string[];
  triggers: TriggerDefinition[];
  data_points: DataPointDefinition[];
  automation_logic: AutomationStep[];
  discovery_questions: string[];
  implementation_notes: string | null;
  hours_estimate: number;
  hours_confidence: ConfidenceLevel;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface TriggerDefinition {
  name: string;
  description: string;
}

export interface DataPointDefinition {
  name: string;
  type: string;
  description: string;
}

export interface AutomationStep {
  section: string;
  steps: string[];
}

export interface Transcript {
  id: string;
  deal_id: string | null;
  fathom_id: string | null;
  title: string | null;
  meeting_date: string | null;
  duration_minutes: number | null;
  participants: string[];
  full_text: string | null;
  summary: string | null;
  action_items: ActionItem[];
  client_match_confidence: number | null;
  processed_at: string | null;
  created_at: string;
}

export interface ActionItem {
  id: string;
  text: string;
  assignee: string | null;
  due_date: string | null;
  completed: boolean;
}

export interface TranscriptChunk {
  id: string;
  transcript_id: string;
  chunk_index: number;
  content: string;
  embedding: number[] | null;
  start_timestamp: string | null;
  speaker: string | null;
  created_at: string;
}

export interface HoursEntry {
  id: string;
  deal_id: string;
  module_id: string | null;
  superops_id: string | null;
  date: string;
  hours: number;
  description: string | null;
  worker_name: string | null;
  billable: boolean;
  created_at: string;
}

export interface ChangeRequest {
  id: string;
  deal_id: string;
  transcript_id: string | null;
  title: string;
  description: string | null;
  source: ChangeRequestSource;
  status: ChangeRequestStatus;
  hours_impact: number | null;
  detected_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
  resolution_notes: string | null;
  created_at: string;
}

export interface Proposal {
  id: string;
  deal_id: string;
  transcript_id: string | null;
  version_number: number;
  status: ProposalStatus;
  problem_statement: string | null;
  proposed_solution: string | null;
  roi_statement: string | null;
  suggested_modules: SuggestedModule[];
  key_quotes: KeyQuote[];
  full_content: string | null;
  created_by: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
}

export interface SuggestedModule {
  name: string;
  description: string;
  estimated_hours: number;
}

export interface KeyQuote {
  text: string;
  speaker: string;
  timestamp: string | null;
  context: string | null;
}

// View types

export interface DealSummary extends Deal {
  client_name: string;
  client_short_name: string | null;
  current_scope_id: string | null;
  current_scope_version: number | null;
  scoped_hours: number | null;
  hours_used: number;
  transcript_count: number;
  pending_creep_items: number;
  last_meeting_date: string | null;
  days_in_stage: number;
}

export interface DeliveryHealth {
  deal_id: string;
  client_name: string;
  client_short_name: string | null;
  employee_name: string | null;
  employee_role: string | null;
  status: DealStatus;
  pm_owner: string | null;
  mason_owner: string | null;
  start_date: string | null;
  target_completion: string | null;
  scoped_hours: number | null;
  hours_used: number;
  hours_percent: number;
  pending_creep_items: number;
  last_meeting_date: string | null;
  days_since_meeting: number | null;
  health_status: 'on_track' | 'watch' | 'at_risk';
}

// API types

export interface FathomRecording {
  id: string;
  title: string;
  created_at: string;
  duration_seconds: number;
  participants: string[];
  status: string;
}

export interface FathomTranscript {
  id: string;
  segments: FathomSegment[];
  full_text: string;
}

export interface FathomSegment {
  speaker: string;
  start_time: string;
  end_time: string;
  text: string;
}

export interface SuperOpsTimeEntry {
  id: string;
  project_id: string;
  date: string;
  hours: number;
  description: string;
  user: {
    id: string;
    name: string;
  };
  billable: boolean;
}

// Agent types

export interface AgentQuery {
  question: string;
  client_id?: string;
  deal_id?: string;
}

export interface AgentResponse {
  answer: string;
  sources: AgentSource[];
  suggested_followups?: string[];
}

export interface AgentSource {
  type: 'transcript' | 'scope' | 'proposal';
  id: string;
  title: string;
  date?: string;
  excerpt?: string;
}

export interface SimilarChunk {
  chunk_id: string;
  transcript_id: string;
  transcript_title: string;
  deal_id: string | null;
  content: string;
  similarity: number;
}
