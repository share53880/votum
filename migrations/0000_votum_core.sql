-- VOTUM core data model. Run once against the CloudBase PostgreSQL database.
-- The application server, not browser clients, owns database access.

CREATE TABLE IF NOT EXISTS surveys (
  id varchar PRIMARY KEY,
  code varchar(12) NOT NULL UNIQUE,
  title text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  theme varchar(32) NOT NULL DEFAULT 'lavender',
  owner_secret_hash varchar(128) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS questions (
  id varchar PRIMARY KEY,
  survey_id varchar NOT NULL REFERENCES surveys(id) ON DELETE CASCADE,
  creator_participant_hash varchar(128) NOT NULL,
  type varchar(16) NOT NULL CHECK (type IN ('single', 'multiple', 'text')),
  title text NOT NULL,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  required integer NOT NULL DEFAULT 0 CHECK (required IN (0, 1)),
  sort_order integer NOT NULL DEFAULT 0,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS questions_survey_sort_idx ON questions (survey_id, sort_order, created_at);

CREATE TABLE IF NOT EXISTS responses (
  id varchar PRIMARY KEY,
  survey_id varchar NOT NULL REFERENCES surveys(id) ON DELETE CASCADE,
  participant_hash varchar(128) NOT NULL,
  answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  CONSTRAINT responses_survey_participant_unique UNIQUE (survey_id, participant_hash)
);

CREATE INDEX IF NOT EXISTS responses_survey_created_idx ON responses (survey_id, created_at);
