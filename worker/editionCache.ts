import type {
  EditionPageResponse,
  EditionSourceFilter,
} from "../src/types/archiveApi.ts";

export const EDITION_CACHE_CONTROL =
  "public, max-age=0, must-revalidate, s-maxage=86400, stale-while-revalidate=60";

export async function computeEditionEtag(
  edition: EditionPageResponse,
  query: {
    page: number;
    limit: number;
    source: EditionSourceFilter;
    q: string;
  }
): Promise<string> {
  const itemSignature = edition.items
    .map((item) => `${item.id}:${item.revision ?? item.contentHash}`)
    .join(",");

  const payload = [
    edition.updatedAt,
    edition.languageSignature,
    query.page,
    query.limit,
    query.source,
    query.q.trim(),
    edition.totalItems,
    edition.totalPages,
    edition.sourceCounts.all,
    edition.sourceCounts["Yle Uutiset"],
    edition.sourceCounts["Ilta-Sanomat"],
    itemSignature,
  ].join("|");

  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(payload)
  );
  const shortHex = Array.from(new Uint8Array(digest).slice(0, 8))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `"ed-${shortHex}"`;
}

function normalizeEtagToken(token: string): string {
  const trimmed = token.trim();
  if (trimmed.startsWith("W/") || trimmed.startsWith("w/")) {
    return trimmed.slice(2).trim();
  }
  return trimmed;
}

export function matchesIfNoneMatch(
  headerValue: string | null | undefined,
  currentEtag: string
): boolean {
  if (!headerValue) return false;
  const normalizedTarget = normalizeEtagToken(currentEtag);
  return headerValue
    .split(",")
    .map(normalizeEtagToken)
    .some((candidate) => candidate === "*" || candidate === normalizedTarget);
}
