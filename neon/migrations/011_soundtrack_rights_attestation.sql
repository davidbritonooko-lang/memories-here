-- Record the user's rights attestation when registering uploaded audio.
ALTER TABLE public.tracks
  ADD COLUMN IF NOT EXISTS rights_confirmed_at TIMESTAMPTZ;

-- Retire the legacy RPC so callers cannot register tracks without attesting.
REVOKE ALL ON FUNCTION public.create_next_track(TEXT, TEXT, TEXT, BIGINT)
  FROM PUBLIC, anonymous, authenticated;

CREATE OR REPLACE FUNCTION public.create_next_track(
  p_title TEXT,
  p_storage_path TEXT,
  p_mime_type TEXT,
  p_file_size BIGINT,
  p_rights_confirmed BOOLEAN
)
RETURNS SETOF public.tracks
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, internal
AS $function$
DECLARE
  v_world_id UUID := internal.current_world_id();
  v_track_number INTEGER;
  v_title TEXT;
BEGIN
  IF v_world_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '28000';
  END IF;
  IF p_rights_confirmed IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'You must confirm that you own or have permission to upload this audio.' USING ERRCODE = '22023';
  END IF;
  IF p_storage_path !~ ('^' || v_world_id::text || '/audio/') THEN
    RAISE EXCEPTION 'Track storage path does not belong to this world.' USING ERRCODE = '22023';
  END IF;
  IF p_file_size <= 0 THEN
    RAISE EXCEPTION 'Track file size must be positive.' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(v_world_id::text, 0));
  SELECT COALESCE(MAX(track_number), 0) + 1
  INTO v_track_number
  FROM public.tracks
  WHERE world_id = v_world_id;

  v_title := COALESCE(
    NULLIF(btrim(p_title), ''),
    'TRACK ' || CASE
      WHEN v_track_number < 10 THEN '0' || v_track_number::text
      ELSE v_track_number::text
    END
  );

  RETURN QUERY
  INSERT INTO public.tracks (
    world_id, track_number, title, storage_path, mime_type, file_size, rights_confirmed_at
  )
  VALUES (
    v_world_id, v_track_number, v_title, p_storage_path, p_mime_type, p_file_size, now()
  )
  RETURNING *;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_next_track(TEXT, TEXT, TEXT, BIGINT, BOOLEAN)
  FROM PUBLIC, anonymous;
GRANT EXECUTE ON FUNCTION public.create_next_track(TEXT, TEXT, TEXT, BIGINT, BOOLEAN)
  TO authenticated;
