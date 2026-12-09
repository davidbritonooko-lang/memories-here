-- Prevent authenticated clients from bypassing the Soundtrack rights RPC.
-- The SECURITY DEFINER RPC derives the world from the verified JWT claim,
-- validates the storage prefix and requires an explicit positive attestation.

ALTER FUNCTION public.create_next_track(TEXT, TEXT, TEXT, BIGINT, BOOLEAN)
  SECURITY DEFINER;
ALTER FUNCTION public.create_next_track(TEXT, TEXT, TEXT, BIGINT, BOOLEAN)
  SET search_path = pg_catalog, public, internal;

REVOKE INSERT ON TABLE public.tracks FROM authenticated;

CREATE OR REPLACE FUNCTION public.prevent_track_rights_attestation_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.rights_confirmed_at IS NULL THEN
    RAISE EXCEPTION 'Soundtrack rights confirmation is required.' USING ERRCODE = '22023';
  END IF;

  IF TG_OP = 'UPDATE'
     AND NEW.rights_confirmed_at IS DISTINCT FROM OLD.rights_confirmed_at THEN
    RAISE EXCEPTION 'Soundtrack rights confirmation is immutable.' USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_prevent_track_rights_attestation_change ON public.tracks;
CREATE TRIGGER trg_prevent_track_rights_attestation_change
BEFORE INSERT OR UPDATE ON public.tracks
FOR EACH ROW
EXECUTE FUNCTION public.prevent_track_rights_attestation_change();
