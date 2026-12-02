# Portal login (社内ポータル)

- Login IDs: `lib/portal/accounts.ts`. Admins (管理 page): `ADMIN_IDS` there (m1 代表取締役, m3 部長).
- Passwords: R2 `portal/auth.json`, scrypt hashes. Logic: `lib/portal/auth.ts`.
- **デモモード** (default ON, for the presentation): anyone without a personal password can log in with the shared
  demo password (`PORTAL_DEMO_PASSWORD`, default `satoh2026`), and the login page shows the demo accounts.
- Going live:
  1. Admin logs in → パスワード変更 → sets their own password.
  2. 管理 → 仮パスワード発行 for each employee, tell them in person. First login opens パスワード変更.
  3. 管理 → デモモード「オフにする」. The demo password stops working and the login page hides it.
     Old demo cookies are rejected within ~20 s.
- 5 wrong passwords in 15 min → that ID is locked for 15 min (管理 → ロック解除).
- Forgotten password → admin issues a new 仮パスワード.
- Cookie key: `PORTAL_SESSION_SECRET` if set, otherwise derived from `R2_SECRET_ACCESS_KEY` (`lib/portal/secret.ts`).
- Reset everything back to the demo state: delete `portal/auth.json` from R2.
