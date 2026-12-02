// Login ID -> member. Passwords live in R2 portal/auth.json (lib/portal/auth.ts):
// each person sets their own; while demo mode is on, accounts without one can use the
// shared demo password (PORTAL_DEMO_PASSWORD, or "satoh2026").
export const accounts: Record<string, string> = {
  sasaki: "m1",
  tanaka: "m2",
  takahashi: "m3",
  ito: "m4",
  watanabe: "m5",
  yamamoto: "m6",
  nakamura: "m7",
  kobayashi: "m8",
  kato: "m9",
  yoshida: "m10",
  yamada: "m11",
  matsumoto: "m12",
};

export const DEMO_PICKS = ["kobayashi", "sasaki", "takahashi", "tanaka"];

// Can open 管理 (demo mode switch, temporary passwords, unlock).
export const ADMIN_IDS = ["m1", "m3"];
