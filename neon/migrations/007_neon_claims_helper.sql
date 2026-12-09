-- Keep the world identity helper and its narrowly scoped grants available to
-- authenticated and anonymous Data API roles. The helper reads the verified
-- PostgREST-compatible JWT claims setting without exposing the protected auth schema.
CREATE SCHEMA IF NOT EXISTS internal;

CREATE OR REPLACE FUNCTION internal.current_world_id()
RETURNS UUID
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $function$
  SELECT NULLIF(
    NULLIF(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub',
    ''
  )::uuid;
$function$;

REVOKE ALL ON FUNCTION internal.current_world_id() FROM PUBLIC;
GRANT USAGE ON SCHEMA internal TO authenticated, anonymous;
GRANT EXECUTE ON FUNCTION internal.current_world_id() TO authenticated, anonymous;
