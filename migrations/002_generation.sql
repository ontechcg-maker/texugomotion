CREATE TABLE generations (
  id uuid PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES projects ON DELETE CASCADE,
  provider text NOT NULL,
  remote_id text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done', 'failed')),
  asset_id uuid REFERENCES assets ON DELETE SET NULL,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  checked_at timestamptz
);
CREATE INDEX generations_project ON generations(project_id, created_at DESC);
