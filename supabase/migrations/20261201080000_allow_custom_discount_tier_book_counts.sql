-- Allow admins to add custom quantity discount tiers beyond 2 and 3 books (e.g., 4+, 5+, up to 50)
ALTER TABLE public.discount_rules
  DROP CONSTRAINT IF EXISTS discount_rules_book_count_check;

ALTER TABLE public.discount_rules
  ADD CONSTRAINT discount_rules_book_count_check
  CHECK (book_count >= 2 AND book_count <= 50);
