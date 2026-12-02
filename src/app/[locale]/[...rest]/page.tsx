import { notFound } from "next/navigation";

/**
 * Catch-all route inside `/[locale]` so ANY unknown Arabic or English path
 * triggers `notFound()` and renders `src/app/[locale]/not-found.tsx` with true HTTP 404.
 */
export default function LocaleCatchAllNotFoundPage() {
  notFound();
}
