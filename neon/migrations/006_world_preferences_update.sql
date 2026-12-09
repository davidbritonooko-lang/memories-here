-- Allow a world to update only its own preferences through its short-lived JWT.
-- The JWT subject is set server-side to the world ID after validating the
-- HttpOnly access-identity cookie; clients cannot choose another world ID.
GRANT UPDATE (preferences, updated_at)
  ON TABLE public.worlds TO authenticated;

DROP POLICY IF EXISTS world_owner_update_preferences ON public.worlds;

CREATE POLICY world_owner_update_preferences ON public.worlds
  FOR UPDATE TO authenticated
  USING (id = (SELECT internal.current_world_id()))
  WITH CHECK (id = (SELECT internal.current_world_id()));
