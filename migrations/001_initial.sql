CREATE TABLE projects (
  id uuid PRIMARY KEY,
  owner text NOT NULL,
  name text NOT NULL,
  description text NOT NULL,
  mode text NOT NULL,
  stage text NOT NULL,
  settings jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX projects_owner ON projects(owner, updated_at DESC);

CREATE TABLE assets (
  id uuid PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES projects ON DELETE CASCADE,
  name text NOT NULL,
  mime text NOT NULL,
  size bigint NOT NULL CHECK (size > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX assets_project ON assets(project_id);

CREATE TABLE scenes (
  id uuid PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES projects ON DELETE CASCADE,
  position integer NOT NULL,
  title text NOT NULL,
  notes text NOT NULL,
  camera text NOT NULL,
  duration double precision NOT NULL,
  asset_id uuid REFERENCES assets ON DELETE SET NULL,
  in_point double precision NOT NULL DEFAULT 0,
  UNIQUE (project_id, position) DEFERRABLE INITIALLY IMMEDIATE
);

CREATE TABLE studio_records (
  project_id uuid NOT NULL REFERENCES projects ON DELETE CASCADE,
  module text NOT NULL,
  values jsonb NOT NULL,
  PRIMARY KEY (project_id, module)
);

CREATE TABLE provider_assignments (
  activity text PRIMARY KEY,
  provider text NOT NULL,
  model text NOT NULL
);
CREATE TABLE usage_limits (
  bucket text NOT NULL,
  period date NOT NULL DEFAULT CURRENT_DATE,
  attempts integer NOT NULL DEFAULT 1,
  PRIMARY KEY (bucket, period)
);
CREATE TABLE renders (
  id uuid PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES projects ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'done', 'failed')),
  snapshot jsonb NOT NULL,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz
);
CREATE INDEX renders_queue ON renders(status, created_at);
