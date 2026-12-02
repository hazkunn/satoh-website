// Key for the signed portal session cookie (shared by lib/portal/session.ts and proxy.ts).
// PORTAL_SESSION_SECRET wins when it is set. Otherwise the key is derived from the R2 secret,
// which is already a private server-only value, so a deploy without the extra env var is still
// unforgeable. The literal fallback only applies to a local checkout with no R2 credentials at all.
const raw =
  process.env.PORTAL_SESSION_SECRET ||
  (process.env.R2_SECRET_ACCESS_KEY
    ? `satoh-portal-session:${process.env.R2_SECRET_ACCESS_KEY}`
    : "satoh-portal-local-only-secret-0000");

export const SESSION_KEY = new TextEncoder().encode(raw);
