// Private KYC document access.
//
// Uploaded documents live outside public/ (see /api/upload) and are only
// reachable through /api/uploads/<phone>/<file> with a short-lived signed
// URL. The canonical fileUrl stored in the database is unsigned; list
// endpoints (vendor dashboard, admin queue) sign it fresh on every read,
// so plain <a href> "View Doc" links keep working without exposing the
// session token in the URL.
import crypto from "crypto";

export const PRIVATE_UPLOAD_PREFIX = "/api/uploads/";
const SIGNED_URL_TTL_SECONDS = 60 * 60; // 1 hour

function getSigningSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV === "production") {
    // Fail closed rather than signing with a guessable secret.
    // (PR 1 makes AUTH_SECRET mandatory in production for auth too.)
    throw new Error("AUTH_SECRET must be set to 32+ characters in production");
  }
  return "dev-only-secret-change-me";
}

/** True only for upload URLs issued to this vendor by /api/upload. */
export function isOwnedUploadUrl(fileUrl: unknown, phone: string): boolean {
  if (typeof fileUrl !== "string") return false;
  const pattern = new RegExp(
    `^/api/uploads/${phone}/[A-Za-z0-9][A-Za-z0-9._-]*\\.(jpg|png|pdf)$`
  );
  return pattern.test(fileUrl);
}

function signature(path: string, expiresAt: number): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(`${path}:${expiresAt}`)
    .digest("hex");
}

/** Append a 1-hour signature to a private upload URL. Legacy public
 *  /uploads/... URLs are returned unchanged (migrate those files and
 *  update their Document rows to retire them). */
export function signDocumentUrl(fileUrl: string): string {
  if (!fileUrl.startsWith(PRIVATE_UPLOAD_PREFIX)) return fileUrl;
  const expiresAt = Math.floor(Date.now() / 1000) + SIGNED_URL_TTL_SECONDS;
  const sig = signature(fileUrl, expiresAt);
  return `${fileUrl}?exp=${expiresAt}&sig=${sig}`;
}

export function verifyDocumentSignature(
  path: string,
  exp: string | null,
  sig: string | null
): boolean {
  if (!exp || !sig) return false;
  const expiresAt = Number(exp);
  if (!Number.isFinite(expiresAt) || expiresAt * 1000 < Date.now()) return false;
  const expected = signature(path, expiresAt);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function signDocuments<T extends { fileUrl: string }>(docs: T[]): T[] {
  return docs.map((d) => ({ ...d, fileUrl: signDocumentUrl(d.fileUrl) }));
}
