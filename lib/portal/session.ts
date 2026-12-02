import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { SESSION_KEY as SECRET } from "./secret";
import { sessionStillValid } from "./auth";

// Signed session cookie for the internal portal (key: lib/portal/secret.ts).
// demo = signed in with the shared demo password; pv = personal password version
// (a password change/reset or turning demo mode off invalidates older cookies).
export const COOKIE = "satoh_portal";
const MAX_AGE = 60 * 60 * 12; // one working day

export type Session = { memberId: string; demo?: boolean; pv?: number };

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
    if (typeof payload.memberId !== "string") return null;
    return { memberId: payload.memberId, demo: payload.demo === true, pv: typeof payload.pv === "number" ? payload.pv : 0 };
  } catch {
    return null;
  }
}

export async function createSession(memberId: string, extra: { demo?: boolean; pv?: number } = {}) {
  const s: Session = { memberId, pv: extra.pv || 0, ...(extra.demo ? { demo: true } : {}) };
  (await cookies()).set(COOKIE, await signSession(s), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function getSession() {
  const s = await verifySession((await cookies()).get(COOKIE)?.value);
  if (!s) return null;
  try {
    return (await sessionStillValid(s)) ? s : null;
  } catch (e) {
    console.error("[portal/session] auth data unreachable", e);
    return null;
  }
}

export async function deleteSession() {
  (await cookies()).delete(COOKIE);
}
