-- Qualify child-row references in Peshtok RLS subqueries.
-- Without qualification, PostgreSQL can resolve video_id to the inner
-- peshtok_videos row instead of the comments/likes row being checked.

DROP POLICY IF EXISTS comments_world_access ON public.comments;
CREATE POLICY comments_world_access ON public.comments
  FOR ALL TO authenticated
  USING (comments.world_id = (SELECT internal.current_world_id()))
  WITH CHECK (
    comments.world_id = (SELECT internal.current_world_id())
    AND EXISTS (
      SELECT 1
      FROM public.peshtok_videos pv
      WHERE pv.id = comments.video_id
        AND pv.world_id = (SELECT internal.current_world_id())
    )
  );

DROP POLICY IF EXISTS likes_world_access ON public.likes;
CREATE POLICY likes_world_access ON public.likes
  FOR ALL TO authenticated
  USING (likes.world_id = (SELECT internal.current_world_id()))
  WITH CHECK (
    likes.world_id = (SELECT internal.current_world_id())
    AND EXISTS (
      SELECT 1
      FROM public.peshtok_videos pv
      WHERE pv.id = likes.video_id
        AND pv.world_id = (SELECT internal.current_world_id())
    )
  );
