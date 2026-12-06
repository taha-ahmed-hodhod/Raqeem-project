-- Non-PII marketing attribution (first-touch & last-touch UTM parameters + safe referrer host)
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS attribution jsonb;
