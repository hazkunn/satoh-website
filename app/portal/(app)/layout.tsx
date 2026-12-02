import { redirect } from "next/navigation";
import { getSession } from "@/lib/portal/session";
import { memberById } from "@/lib/portal/data";
import { isAdmin, readAuth } from "@/lib/portal/auth";
import PortalShell from "@/components/portal/PortalShell";

export const metadata = { title: "SATOH PORTAL | サトー産業 社内ポータル", robots: { index: false } };

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/portal/login");
  const me = memberById(session.memberId);
  if (!me) redirect("/portal/login");
  const u = (await readAuth()).users[session.memberId];
  const notice = session.demo ? "demo" : u?.temp ? "temp" : null;
  return <PortalShell me={me} admin={isAdmin(me.id)} notice={notice}>{children}</PortalShell>;
}
