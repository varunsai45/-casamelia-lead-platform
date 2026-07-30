-- Casamelia Knowledge Base for RAG
-- Run this SQL in Supabase SQL Editor

-- Knowledge pages (stores scraped website data)
CREATE TABLE IF NOT EXISTS knowledge_pages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  url TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  summary TEXT,
  category TEXT DEFAULT 'general',
  last_scraped_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Knowledge chunks (split page content with full-text search)
CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  page_id UUID NOT NULL REFERENCES knowledge_pages(id) ON DELETE CASCADE,
  heading TEXT,
  content TEXT NOT NULL,
  chunk_order INTEGER NOT NULL,
  search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(heading,'') || ' ' || content)) STORED,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_search ON knowledge_chunks USING GIN(search_vector);

-- Full-text search function
CREATE OR REPLACE FUNCTION search_knowledge(query_text TEXT, result_limit INTEGER DEFAULT 5)
RETURNS TABLE(
  id UUID, page_id UUID, heading TEXT, content TEXT, chunk_order INTEGER, created_at TIMESTAMPTZ,
  rank REAL
) LANGUAGE plpgsql AS $$
BEGIN
  RETURN QUERY
  SELECT
    kc.id, kc.page_id, kc.heading, kc.content, kc.chunk_order, kc.created_at,
    ts_rank(kc.search_vector, plainto_tsquery('english', query_text)) AS rank
  FROM knowledge_chunks kc
  WHERE kc.search_vector @@ plainto_tsquery('english', query_text)
  ORDER BY rank DESC
  LIMIT result_limit;
END;
$$;

ALTER TABLE knowledge_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_chunks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can view knowledge pages" ON knowledge_pages;
DROP POLICY IF EXISTS "Admin users can manage knowledge pages" ON knowledge_pages;
DROP POLICY IF EXISTS "Authenticated users can view knowledge chunks" ON knowledge_chunks;
DROP POLICY IF EXISTS "Admin users can manage knowledge chunks" ON knowledge_chunks;

CREATE POLICY "Authenticated users can view knowledge pages" ON knowledge_pages
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Admin users can manage knowledge pages" ON knowledge_pages
  FOR ALL USING (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "Authenticated users can view knowledge chunks" ON knowledge_chunks
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Admin users can manage knowledge chunks" ON knowledge_chunks
  FOR ALL USING (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'));
