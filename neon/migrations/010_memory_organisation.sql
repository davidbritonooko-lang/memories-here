-- First-class memory context, Collections and Life Chapters.
-- All records remain scoped to one private world; no cross-world sharing is added.

ALTER TABLE public.moments
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS category TEXT,
  ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT '{}';

ALTER TABLE public.moments
  ADD COLUMN IF NOT EXISTS search_document TSVECTOR
  GENERATED ALWAYS AS (
    to_tsvector(
      'simple'::regconfig,
      coalesce(title, '') || ' ' || coalesce(description, '') || ' ' || coalesce(category, '')
    )
  ) STORED;

CREATE INDEX IF NOT EXISTS idx_moments_search_document
  ON public.moments USING GIN (search_document);
CREATE INDEX IF NOT EXISTS idx_moments_category
  ON public.moments(world_id, category)
  WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_moments_tags
  ON public.moments USING GIN(tags);

ALTER TABLE public.moments
  ADD CONSTRAINT moments_id_world_id_unique UNIQUE (id, world_id);

CREATE TABLE IF NOT EXISTS public.collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  world_id UUID NOT NULL REFERENCES public.worlds(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, world_id)
);

CREATE TABLE IF NOT EXISTS public.life_chapters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  world_id UUID NOT NULL REFERENCES public.worlds(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  start_date DATE,
  end_date DATE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, world_id),
  CHECK (start_date IS NULL OR end_date IS NULL OR start_date <= end_date)
);

CREATE TABLE IF NOT EXISTS public.collection_moments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  world_id UUID NOT NULL REFERENCES public.worlds(id) ON DELETE CASCADE,
  collection_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (world_id, collection_id, moment_id),
  FOREIGN KEY (collection_id, world_id)
    REFERENCES public.collections(id, world_id) ON DELETE CASCADE,
  FOREIGN KEY (moment_id, world_id)
    REFERENCES public.moments(id, world_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.chapter_moments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  world_id UUID NOT NULL REFERENCES public.worlds(id) ON DELETE CASCADE,
  chapter_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (world_id, moment_id),
  UNIQUE (world_id, chapter_id, moment_id),
  FOREIGN KEY (chapter_id, world_id)
    REFERENCES public.life_chapters(id, world_id) ON DELETE CASCADE,
  FOREIGN KEY (moment_id, world_id)
    REFERENCES public.moments(id, world_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_collections_world_order
  ON public.collections(world_id, sort_order, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_life_chapters_world_order
  ON public.life_chapters(world_id, sort_order, start_date DESC);
CREATE INDEX IF NOT EXISTS idx_collection_moments_collection
  ON public.collection_moments(world_id, collection_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_chapter_moments_chapter
  ON public.chapter_moments(world_id, chapter_id, sort_order);

ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.life_chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_moments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chapter_moments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.collections, public.life_chapters,
  public.collection_moments, public.chapter_moments
FROM anonymous, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.collections,
  public.life_chapters, public.collection_moments, public.chapter_moments
TO authenticated;

CREATE POLICY collections_world_access ON public.collections
  FOR ALL TO authenticated
  USING (world_id = (SELECT internal.current_world_id()))
  WITH CHECK (world_id = (SELECT internal.current_world_id()));

CREATE POLICY life_chapters_world_access ON public.life_chapters
  FOR ALL TO authenticated
  USING (world_id = (SELECT internal.current_world_id()))
  WITH CHECK (world_id = (SELECT internal.current_world_id()));

CREATE POLICY collection_moments_world_access ON public.collection_moments
  FOR ALL TO authenticated
  USING (world_id = (SELECT internal.current_world_id()))
  WITH CHECK (world_id = (SELECT internal.current_world_id()));

CREATE POLICY chapter_moments_world_access ON public.chapter_moments
  FOR ALL TO authenticated
  USING (world_id = (SELECT internal.current_world_id()))
  WITH CHECK (world_id = (SELECT internal.current_world_id()));

CREATE OR REPLACE FUNCTION public.list_world_moments_on_this_day(
  p_month INTEGER,
  p_day INTEGER,
  p_before_year INTEGER
)
RETURNS SETOF public.moments
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public, internal
AS $function$
  SELECT m.*
  FROM public.moments m
  WHERE m.world_id = (SELECT internal.current_world_id())
    AND m.archived_at IS NULL
    AND m.is_draft = false
    AND EXTRACT(MONTH FROM m.date) = p_month
    AND EXTRACT(DAY FROM m.date) = p_day
    AND EXTRACT(YEAR FROM m.date) < p_before_year
  ORDER BY m.date DESC;
$function$;

REVOKE ALL ON FUNCTION public.list_world_moments_on_this_day(INTEGER, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_world_moments_on_this_day(INTEGER, INTEGER, INTEGER) TO authenticated;
