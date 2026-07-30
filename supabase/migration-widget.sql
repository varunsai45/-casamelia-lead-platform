-- Allow anonymous conversations for website widget
ALTER TABLE conversations ALTER COLUMN lead_id DROP NOT NULL;

-- Add website channel and session tracking
ALTER TABLE conversations DROP CONSTRAINT IF EXISTS conversations_channel_check;
ALTER TABLE conversations ADD CONSTRAINT conversations_channel_check
  CHECK (channel IN ('whatsapp', 'voice', 'manual', 'email', 'website'));

ALTER TABLE conversations ADD COLUMN IF NOT EXISTS session_id TEXT;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS lead_name TEXT;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS lead_phone TEXT;

CREATE INDEX IF NOT EXISTS idx_conversations_session ON conversations(session_id);
