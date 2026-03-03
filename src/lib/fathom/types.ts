/**
 * Fathom API Types
 * Based on Fathom API documentation
 */

export interface FathomRecording {
  recording_id: number
  title: string
  meeting_title: string
  url: string
  created_at: string
  recording_start_time?: string
  recording_end_time?: string
  transcript?: string | null
  default_summary?: string | null
  action_items?: any[] | null
  calendar_invitees: FathomParticipant[]
  recorded_by?: {
    name: string
    email: string
    email_domain: string
    team?: string
  }
}

export interface FathomParticipant {
  name: string
  email: string
  email_domain: string
  is_external: boolean
  matched_speaker_display_name?: string | null
}

export interface FathomTranscript {
  id: string
  recording_id: string
  segments: FathomSegment[]
  full_text: string
}

export interface FathomSegment {
  speaker: string
  start_time: number // seconds
  end_time: number // seconds
  text: string
}

export interface FathomActionItem {
  id: string
  text: string
  assignee?: string
  due_date?: string
  completed: boolean
}

export interface FathomSummary {
  recording_id: string
  summary: string
  key_points?: string[]
  action_items?: FathomActionItem[]
}

export interface FathomListRecordingsParams {
  limit?: number
  offset?: number
  since?: string // ISO 8601 date
  until?: string // ISO 8601 date
}

export interface FathomAPIResponse<T> {
  data: T
  success: boolean
  error?: string
}
