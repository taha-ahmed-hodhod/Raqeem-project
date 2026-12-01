import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CustomerReviewRow } from "@/lib/supabase/types";
import { AdminReviewsManager } from "@/features/reviews/admin-reviews-manager";

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("customer_reviews")
    .select("*")
    .order("created_at", { ascending: false });

  const reviews = (data ?? []) as CustomerReviewRow[];

  return <AdminReviewsManager initialReviews={reviews} />;
}
