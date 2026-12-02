import { redirect } from "next/navigation";
import { getSession } from "@/lib/portal/session";
import { members } from "@/lib/portal/data";
import { failState, isAdmin, loginIdOf, readAuth } from "@/lib/portal/auth";
import AdminPanel, { type Row } from "./AdminPanel";

export const metadata = { title: "管理 | SATOH PORTAL" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const s = await getSession();
  if (!s) redirect("/portal/login");
  if (!isAdmin(s.memberId)) redirect("/portal");
  const doc = await readAuth(true);
  const rows: Row[] = members
    .filter((m) => loginIdOf(m.id))
    .map((m) => {
      const u = doc.users[m.id];
      return {
        id: m.id, name: m.name, dept: m.dept, loginId: loginIdOf(m.id),
        pw: !u ? "none" : u.temp ? "temp" : "set",
        at: u?.at.slice(0, 10) || "",
        ...failState(doc, loginIdOf(m.id)),
        self: m.id === s.memberId,
      };
    });
  const meHasPw = !!doc.users[s.memberId] && !doc.users[s.memberId].temp;
  return <AdminPanel rows={rows} demoMode={doc.demoMode} meHasPw={meHasPw} />;
}
