-- Enable pgvector extension for vector similarity search
CREATE EXTENSION IF NOT EXISTS vector;

-- Add embedding column to transcripts table
ALTER TABLE transcripts
ADD COLUMN IF NOT EXISTS embedding vector(1536); -- OpenAI text-embedding-3-small dimension

-- Create index for vector similarity search (using cosine distance)
CREATE INDEX IF NOT EXISTS transcripts_embedding_idx
ON transcripts
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

-- Drop existing functions if they exist (CASCADE will drop all versions)
DROP FUNCTION IF EXISTS search_transcripts CASCADE;
DROP FUNCTION IF EXISTS find_similar_transcripts CASCADE;

-- Create RPC function for vector similarity search
CREATE OR REPLACE FUNCTION search_transcripts(
  query_embedding TEXT,
  match_threshold FLOAT DEFAULT 0.7,
  match_count INT DEFAULT 10
)
RETURNS TABLE (
  id UUID,
  client_id UUID,
  client_name TEXT,
  title TEXT,
  date TIMESTAMPTZ,
  similarity FLOAT,
  snippet TEXT,
  transcript_type transcript_type
)
LANGUAGE plpgsql
AS $$
DECLARE
  query_vec vector(1536);
BEGIN
  -- Parse the JSON string into a vector
  query_vec := query_embedding::vector;

  RETURN QUERY
  SELECT
    t.id,
    d.client_id AS client_id,
    c.name AS client_name,
    t.title,
    t.meeting_date AS date,
    1 - (t.embedding <=> query_vec) AS similarity,
    COALESCE(
      LEFT(t.summary, 200),
      LEFT(t.full_text, 200),
      'No content available'
    ) AS snippet,
    t.transcript_type
  FROM transcripts t
  LEFT JOIN deals d ON t.deal_id = d.id
  LEFT JOIN clients c ON d.client_id = c.id
  WHERE
    t.embedding IS NOT NULL
    AND (1 - (t.embedding <=> query_vec)) >= match_threshold
  ORDER BY t.embedding <=> query_vec
  LIMIT match_count;
END;
$$;

-- Create function to find similar transcripts based on a transcript ID
CREATE OR REPLACE FUNCTION find_similar_transcripts(
  source_transcript_id UUID,
  match_threshold FLOAT DEFAULT 0.7,
  match_count INT DEFAULT 5
)
RETURNS TABLE (
  id UUID,
  client_id UUID,
  client_name TEXT,
  title TEXT,
  date TIMESTAMPTZ,
  similarity FLOAT,
  snippet TEXT,
  transcript_type transcript_type
)
LANGUAGE plpgsql
AS $$
DECLARE
  source_embedding vector(1536);
BEGIN
  -- Get the embedding of the source transcript
  SELECT embedding INTO source_embedding
  FROM transcripts
  WHERE transcripts.id = source_transcript_id;

  IF source_embedding IS NULL THEN
    RAISE EXCEPTION 'Source transcript not found or has no embedding';
  END IF;

  RETURN QUERY
  SELECT
    t.id,
    d.client_id AS client_id,
    c.name AS client_name,
    t.title,
    t.meeting_date AS date,
    1 - (t.embedding <=> source_embedding) AS similarity,
    COALESCE(
      LEFT(t.summary, 200),
      LEFT(t.full_text, 200),
      'No content available'
    ) AS snippet,
    t.transcript_type
  FROM transcripts t
  LEFT JOIN deals d ON t.deal_id = d.id
  LEFT JOIN clients c ON d.client_id = c.id
  WHERE
    t.id != source_transcript_id
    AND t.embedding IS NOT NULL
    AND (1 - (t.embedding <=> source_embedding)) >= match_threshold
  ORDER BY t.embedding <=> source_embedding
  LIMIT match_count;
END;
$$;

-- Create view for embeddings status
CREATE OR REPLACE VIEW v_embedding_stats AS
SELECT
  COUNT(*) AS total_transcripts,
  COUNT(embedding) AS embedded_transcripts,
  COUNT(*) - COUNT(embedding) AS missing_embeddings,
  ROUND(
    ((COUNT(embedding)::NUMERIC / NULLIF(COUNT(*), 0)) * 100)::NUMERIC,
    2
  ) AS embed_percentage
FROM transcripts
WHERE full_text IS NOT NULL OR summary IS NOT NULL;

COMMENT ON VIEW v_embedding_stats IS 'Statistics about transcript embeddings';
COMMENT ON FUNCTION search_transcripts IS 'Performs vector similarity search on transcripts using cosine distance';
COMMENT ON FUNCTION find_similar_transcripts IS 'Finds transcripts similar to a given transcript';
COMMENT ON COLUMN transcripts.embedding IS 'OpenAI text-embedding-3-small vector (1536 dimensions)';
