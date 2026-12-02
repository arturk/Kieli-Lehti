import crypto from "node:crypto";

const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (compatible; KieliJaLehti/1.0; Finnish-Learning-Reader)";

const ALLOWED_PUBLISHER_HOSTS = new Set([
  "yle.fi",
  "feeds.yle.fi",
  "www.yle.fi",
  "is.fi",
  "www.is.fi",
]);

export function cleanFinnishText(input: string): string {
  return input
    .replace(/\u00AD/g, "")
    .replace(/\u00A0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function hashContent(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 16);
}

export function assertAllowedPublisherUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "https:") {
    throw new Error(`Unsupported protocol for publisher fetch: ${parsed.protocol}`);
  }
  if (!ALLOWED_PUBLISHER_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error(`Host not in publisher allowlist: ${parsed.hostname}`);
  }
  return parsed;
}

export async function fetchPublisherText(
  rawUrl: string,
  timeoutMs = 12000
): Promise<string> {
  const safeUrl = assertAllowedPublisherUrl(rawUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(safeUrl.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent": DEFAULT_USER_AGENT,
        Accept: "application/rss+xml, application/xml, text/html;q=0.9,*/*;q=0.8",
        "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8",
      },
    });
    if (res.url) {
      assertAllowedPublisherUrl(res.url);
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${safeUrl.hostname}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}
