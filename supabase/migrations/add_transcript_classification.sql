-- Add transcript classification
-- Differentiates between client delivery calls, sales calls, and internal meetings

-- Create enum for transcript types
CREATE TYPE transcript_type AS ENUM (
  'client_delivery',   -- Weekly client calls, implementation discussions
  'sales',            -- Pre-sale calls, discovery, scoping with prospects
  'internal',         -- Internal team meetings (standups, planning, etc.)
  'internal_client'   -- Internal discussions about a specific client
);

-- Add classification columns to transcripts table
ALTER TABLE transcripts
ADD COLUMN transcript_type transcript_type,
ADD COLUMN classification_confidence INTEGER, -- 0-100
ADD COLUMN is_client_facing BOOLEAN DEFAULT false,
ADD COLUMN auto_classified BOOLEAN DEFAULT false;

-- Create index for filtering by type
CREATE INDEX idx_transcripts_type ON transcripts(transcript_type);
CREATE INDEX idx_transcripts_client_facing ON transcripts(is_client_facing);

-- Add comment
COMMENT ON COLUMN transcripts.transcript_type IS 'Type of meeting: client_delivery, sales, internal, or internal_client';
COMMENT ON COLUMN transcripts.is_client_facing IS 'True if external clients/prospects were in the meeting';
