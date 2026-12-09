-- Make private Peshtok engagement idempotent and keep denormalised counts accurate.
-- This migration does not enable cross-world discovery or sharing.

-- A world can have at most one like per private video.
WITH ranked_likes AS (
  SELECT id,
         row_number() OVER (
           PARTITION BY world_id, video_id
           ORDER BY created_at ASC, id ASC
         ) AS duplicate_rank
  FROM public.likes
)
DELETE FROM public.likes l
USING ranked_likes r
WHERE l.id = r.id
  AND r.duplicate_rank > 1;

CREATE UNIQUE INDEX IF NOT EXISTS idx_likes_world_video_unique
  ON public.likes(world_id, video_id);

CREATE OR REPLACE FUNCTION public.set_peshtok_like(
  p_video_id UUID,
  p_liked BOOLEAN
)
RETURNS TABLE(liked BOOLEAN, likes_count INTEGER)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, internal
AS $function$
DECLARE
  v_world_id UUID := internal.current_world_id();
  v_count INTEGER;
BEGIN
  IF v_world_id IS NULL THEN
    RAISE EXCEPTION 'Authenticated world is required.' USING ERRCODE = '28000';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.peshtok_videos pv
    WHERE pv.id = p_video_id
      AND pv.world_id = v_world_id
  ) THEN
    RAISE EXCEPTION 'Video not found.' USING ERRCODE = 'P0002';
  END IF;

  IF p_liked THEN
    INSERT INTO public.likes (world_id, video_id)
    VALUES (v_world_id, p_video_id)
    ON CONFLICT (world_id, video_id) DO NOTHING;
  ELSE
    DELETE FROM public.likes l
    WHERE l.world_id = v_world_id
      AND l.video_id = p_video_id;
  END IF;

  SELECT count(*)::INTEGER
  INTO v_count
  FROM public.likes l
  WHERE l.world_id = v_world_id
    AND l.video_id = p_video_id;

  UPDATE public.peshtok_videos pv
  SET likes_count = v_count
  WHERE pv.id = p_video_id
    AND pv.world_id = v_world_id;

  RETURN QUERY SELECT p_liked, v_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.set_peshtok_like(UUID, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_peshtok_like(UUID, BOOLEAN) TO authenticated;

-- Keep comment counts in sync with genuine comments only. Legacy synthetic rows
-- remain hidden from the product and are excluded from the public-facing count.
CREATE OR REPLACE FUNCTION public.refresh_peshtok_comment_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_video_id UUID;
  v_world_id UUID;
BEGIN
  v_video_id := COALESCE(NEW.video_id, OLD.video_id);
  v_world_id := COALESCE(NEW.world_id, OLD.world_id);

  UPDATE public.peshtok_videos pv
  SET comments_count = (
    SELECT count(*)::INTEGER
    FROM public.comments c
    WHERE c.video_id = v_video_id
      AND c.world_id = v_world_id
      AND c.is_simulated = false
  )
  WHERE pv.id = v_video_id
    AND pv.world_id = v_world_id;

  RETURN NULL;
END;
$function$;

DROP TRIGGER IF EXISTS trg_refresh_peshtok_comment_count ON public.comments;
CREATE TRIGGER trg_refresh_peshtok_comment_count
AFTER INSERT OR UPDATE OR DELETE
ON public.comments
FOR EACH ROW
EXECUTE FUNCTION public.refresh_peshtok_comment_count();

UPDATE public.peshtok_videos pv
SET likes_count = (
      SELECT count(*)::INTEGER
      FROM public.likes l
      WHERE l.world_id = pv.world_id
        AND l.video_id = pv.id
    ),
    comments_count = (
      SELECT count(*)::INTEGER
      FROM public.comments c
      WHERE c.world_id = pv.world_id
        AND c.video_id = pv.id
        AND c.is_simulated = false
    );
