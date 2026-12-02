import { redirect } from "next/navigation";
import { getSession } from "@/lib/portal/session";
import { memberById } from "@/lib/portal/data";
import PortalShell from "@/components/portal/PortalShell";

export const metadata = { title: "SATOH PORTAL | サトー産業 社内ポータル", robots: { index: false } };

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/portal/login");
  const me = memberById(session.memberId);
  if (!me) redirect("/portal/login");
  return <PortalShell me={me}>{children}</PortalShell>;
}
