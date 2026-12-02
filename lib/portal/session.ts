import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

// Signed session cookie for the internal portal. Set PORTAL_SESSION_SECRET
// (32+ random chars) in Vercel / .env.local before real use; the fallback is
// only for the local demo.
const SECRET = new TextEncoder().encode(
  process.env.PORTAL_SESSION_SECRET || "satoh-portal-demo-secret-change-me-0000",
);
export const COOKIE = "satoh_portal";
const MAX_AGE = 60 * 60 * 12; // one working day

export type Session = { memberId: string };

export async function signSession(s: Session) {
  return new SignJWT({ ...s })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(SECRET);
}

export async function verifySession(token?: string): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, SECRET, { algorithms: ["HS256"] });
    return typeof payload.memberId === "string" ? { memberId: payload.memberId } : null;
  } catch {
    return null;
  }
}

export async function createSession(memberId: string) {
  (await cookies()).set(COOKIE, await signSession({ memberId }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function getSession() {
  return verifySession((await cookies()).get(COOKIE)?.value);
}

export async function deleteSession() {
  (await cookies()).delete(COOKIE);
}
