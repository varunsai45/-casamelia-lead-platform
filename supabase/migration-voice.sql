-- Voice Calls & IVR

CREATE TABLE IF NOT EXISTS voice_calls (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
  caller_number TEXT NOT NULL,
  caller_name TEXT,
  status TEXT NOT NULL DEFAULT 'incoming' CHECK (status IN ('incoming', 'ivr', 'queued', 'ai_conversation', 'completed', 'missed', 'failed')),
  duration INTEGER DEFAULT 0,
  ivr_path TEXT[] DEFAULT '{}',
  recording_url TEXT,
  transcription TEXT,
  ai_summary TEXT,
  direction TEXT NOT NULL DEFAULT 'inbound' CHECK (direction IN ('inbound', 'outbound')),
  call_sid TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_voice_calls_lead ON voice_calls(lead_id);
CREATE INDEX IF NOT EXISTS idx_voice_calls_caller ON voice_calls(caller_number);
CREATE INDEX IF NOT EXISTS idx_voice_calls_status ON voice_calls(status);
CREATE INDEX IF NOT EXISTS idx_voice_calls_created ON voice_calls(created_at DESC);

ALTER TABLE voice_calls ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can view voice calls" ON voice_calls;
DROP POLICY IF EXISTS "Admin users can manage voice calls" ON voice_calls;

CREATE POLICY "Authenticated users can view voice calls" ON voice_calls
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Admin users can manage voice calls" ON voice_calls
  FOR ALL USING (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'));
