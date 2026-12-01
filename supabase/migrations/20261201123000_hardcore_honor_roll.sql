BEGIN;

-- A qualified record comes from a privileged review of a complete Hardcore run.
-- Browser achievements and leaderboard scores cannot create these records.
CREATE TABLE public.hardcore_honor_roll (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(trim(display_name)) BETWEEN 1 AND 40),
  completed_at timestamptz NOT NULL,
  evidence_ref text NOT NULL UNIQUE CHECK (char_length(trim(evidence_ref)) BETWEEN 1 AND 240),
  verified_at timestamptz NOT NULL DEFAULT now() CHECK (verified_at >= completed_at),
  publish_consent_at timestamptz
);

ALTER TABLE public.hardcore_honor_roll ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hardcore_honor_roll FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT (display_name, completed_at) ON public.hardcore_honor_roll TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hardcore_honor_roll TO service_role;

CREATE POLICY hardcore_honor_roll_public_read
  ON public.hardcore_honor_roll FOR SELECT TO anon, authenticated
  USING (publish_consent_at IS NOT NULL);

CREATE INDEX hardcore_honor_roll_public_order
  ON public.hardcore_honor_roll (completed_at DESC, display_name)
  WHERE publish_consent_at IS NOT NULL;

COMMIT;
