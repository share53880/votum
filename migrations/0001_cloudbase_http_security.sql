-- CloudBase PostgreSQL HTTP/RPC support for VOTUM.
-- Run this once in the CloudBase PostgreSQL SQL console after 0000_votum_core.sql.
-- The browser never receives the service API key; only CloudBase Run calls these tables.

ALTER TABLE surveys ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE responses ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE surveys, questions, responses FROM anon, authenticated;
GRANT ALL ON TABLE surveys, questions, responses TO service_role;

CREATE OR REPLACE FUNCTION public.votum_create_question(
  p_id varchar, p_survey_id varchar, p_creator_participant_hash varchar,
  p_type varchar, p_title text, p_options jsonb, p_required boolean
)
RETURNS SETOF public.questions
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  next_sort_order integer;
BEGIN
  IF COALESCE(current_setting('request.jwt.claims', true)::json->>'role', '') <> 'service_role' THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext(p_survey_id));
  SELECT COALESCE(MAX(sort_order), -1) + 1 INTO next_sort_order FROM questions WHERE survey_id = p_survey_id;
  RETURN QUERY INSERT INTO questions (id, survey_id, creator_participant_hash, type, title, options, required, sort_order)
  VALUES (p_id, p_survey_id, p_creator_participant_hash, p_type, p_title, p_options, CASE WHEN p_required THEN 1 ELSE 0 END, next_sort_order)
  RETURNING *;
END;
$$;

REVOKE ALL ON FUNCTION public.votum_create_question(varchar, varchar, varchar, varchar, text, jsonb, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.votum_create_question(varchar, varchar, varchar, varchar, text, jsonb, boolean) TO service_role;
