-- Allow a world to update only its own preferences through its short-lived JWT.
-- The JWT subject is set server-side to the world ID after validating the
-- HttpOnly access-identity cookie; clients cannot choose another world ID.
GRANT UPDATE (preferences, updated_at)
  ON TABLE public.worlds TO authenticated;

CREATE POLICY world_owner_update_preferences ON public.worlds
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));
