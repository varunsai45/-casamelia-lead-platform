-- Brochures & Project Portfolios
CREATE TABLE IF NOT EXISTS brochures (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  description TEXT,
  file_url TEXT NOT NULL,
  file_type TEXT NOT NULL DEFAULT 'pdf' CHECK (file_type IN ('pdf', 'image', 'video', 'link')),
  file_size INTEGER,
  thumbnail_url TEXT,
  category TEXT DEFAULT 'general' CHECK (category IN ('general', 'villa', 'apartment', 'commercial', 'kitchen', 'portfolio', 'price_list')),
  is_active BOOLEAN DEFAULT TRUE,
  project_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE brochures ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can view brochures" ON brochures;
DROP POLICY IF EXISTS "Admin users can manage brochures" ON brochures;
DROP POLICY IF EXISTS "Anyone can view active brochures" ON brochures;

CREATE POLICY "Authenticated users can view brochures" ON brochures
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Admin users can manage brochures" ON brochures
  FOR ALL USING (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "Anyone can view active brochures" ON brochures
  FOR SELECT USING (is_active = TRUE);
