-- Keep both parent counters correct if a comment is moved between videos/worlds.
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
  IF TG_OP = 'UPDATE'
     AND (OLD.video_id IS DISTINCT FROM NEW.video_id OR OLD.world_id IS DISTINCT FROM NEW.world_id) THEN
    UPDATE public.peshtok_videos pv
    SET comments_count = (
      SELECT count(*)::INTEGER
      FROM public.comments c
      WHERE c.video_id = OLD.video_id
        AND c.world_id = OLD.world_id
        AND c.is_simulated = false
    )
    WHERE pv.id = OLD.video_id
      AND pv.world_id = OLD.world_id;
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_video_id := OLD.video_id;
    v_world_id := OLD.world_id;
  ELSE
    v_video_id := NEW.video_id;
    v_world_id := NEW.world_id;
  END IF;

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
