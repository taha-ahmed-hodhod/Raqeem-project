interface JsonLdScriptProps {
  data: Record<string, unknown> | null;
}

/**
 * Safely serializes Schema.org JSON-LD into a server-rendered script tag.
 */
export function JsonLdScript({ data }: JsonLdScriptProps) {
  if (!data) return null;
  const safeJson = JSON.stringify(data).replace(/</g, "\\u003c");
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJson }}
    />
  );
}
