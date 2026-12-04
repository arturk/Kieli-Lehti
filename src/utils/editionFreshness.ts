import type { EditionPageResponse } from "../types/archiveApi";

export function buildEditionSignature(edition: EditionPageResponse): string {
  const itemKeys = edition.items
    .map((item) => `${item.id}:${item.revision ?? item.contentHash}`)
    .join(",");

  return [
    edition.updatedAt,
    edition.languageSignature,
    edition.page,
    edition.limit,
    edition.totalItems,
    edition.totalPages,
    edition.sourceCounts.all,
    edition.sourceCounts["Yle Uutiset"],
    edition.sourceCounts["Ilta-Sanomat"],
    itemKeys,
  ].join("|");
}

export function hasEditionChanged(
  previous: EditionPageResponse | null,
  next: EditionPageResponse
): boolean {
  if (!previous) return true;
  return buildEditionSignature(previous) !== buildEditionSignature(next);
}
