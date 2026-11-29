-- Add optional ordered extra gallery images array to public.portfolio
-- Cover image (`image_url`) always remains position #1 on both the bookshelf and inside the open book modal.
ALTER TABLE public.portfolio
  ADD COLUMN IF NOT EXISTS gallery_images jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Update public.portfolio_entries view to expose gallery_images
CREATE OR REPLACE VIEW public.portfolio_entries
WITH (security_invoker = true) AS
SELECT
  id,
  slug,
  title,
  COALESCE(title_ar, title) AS title_ar,
  COALESCE(title_en, title) AS title_en,
  description_ar,
  description_en,
  image_url,
  cartoon_image_url,
  coloring_page_url,
  book_mockup_url,
  kind,
  kind = 'sample'::text AS is_demo,
  guardian_consent_verified,
  published,
  display_order,
  created_at,
  short_summary_ar,
  short_summary_en,
  story_interests_ar,
  story_interests_en,
  story_idea_ar,
  story_idea_en,
  story_hero_ar,
  story_hero_en,
  show_on_home,
  home_sort_order,
  gallery_images
FROM public.portfolio;
