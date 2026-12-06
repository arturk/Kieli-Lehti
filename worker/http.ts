import type { EditionSourceFilter } from "../src/types/archiveApi.ts";

export function jsonResponse(
  body: unknown,
  init?: { status?: number; headers?: Record<string, string> }
): Response {
  return new Response(JSON.stringify(body), {
    status: init?.status ?? 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...init?.headers,
    },
  });
}

export function parseSourceFilter(raw: string | null): EditionSourceFilter {
  if (raw === "Yle Uutiset" || raw === "Ilta-Sanomat") return raw;
  return "all";
}

export function parsePositiveInt(raw: string | null, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
