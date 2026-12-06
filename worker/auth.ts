export async function verifyBearerSecret(
  request: Request,
  expectedSecret: string | undefined
): Promise<boolean> {
  const normalizedExpected = expectedSecret?.trim();
  if (!normalizedExpected || normalizedExpected.length < 16) {
    return false;
  }
  const authHeader = request.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return false;
  }
  const provided = authHeader.slice("Bearer ".length).trim();
  if (!provided) return false;

  const encoder = new TextEncoder();
  const [aDigest, bDigest] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(normalizedExpected)),
  ]);
  return crypto.subtle.timingSafeEqual(aDigest, bDigest);
}
