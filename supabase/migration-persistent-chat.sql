-- Persistent website chat conversations and lead capture fields

ALTER TABLE conversations ALTER COLUMN lead_id DROP NOT NULL;

ALTER TABLE conversations DROP CONSTRAINT IF EXISTS conversations_channel_check;
ALTER TABLE conversations ADD CONSTRAINT conversations_channel_check
  CHECK (channel IN ('whatsapp', 'voice', 'manual', 'email', 'website'));

ALTER TABLE conversations ADD COLUMN IF NOT EXISTS session_id TEXT;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS lead_name TEXT;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS lead_phone TEXT;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS lead_email TEXT;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS property_type TEXT;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS location TEXT;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS budget TEXT;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS requirements TEXT;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'open';
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

ALTER TABLE conversation_messages DROP CONSTRAINT IF EXISTS conversation_messages_sender_check;
ALTER TABLE conversation_messages ADD CONSTRAINT conversation_messages_sender_check
  CHECK (sender IN ('ai', 'customer', 'agent', 'visitor', 'assistant', 'admin'));

ALTER TABLE lead_projects DROP CONSTRAINT IF EXISTS lead_projects_budget_check;

CREATE INDEX IF NOT EXISTS idx_conversations_session ON conversations(session_id);
CREATE INDEX IF NOT EXISTS idx_conversations_updated_at ON conversations(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversation_messages_created_at ON conversation_messages(conversation_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_website_session_unique
  ON leads(notes)
  WHERE source = 'website' AND notes IS NOT NULL;
