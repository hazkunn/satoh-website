import { NextRequest, NextResponse } from "next/server";
import { body, handle, operator, unauthorized } from "@/lib/portal/operator";
import { MasterError } from "@/lib/master/store";
import { addComment, addFolder, deleteFile, deleteReport, markRead, readDoc, registerFile, registerLink, removeFolder, saveReport } from "@/lib/bunsho/store";

// 報告書・ファイル. GET → {folders, reports, files} · POST {action, ...}

export async function GET() {
  if (!(await operator())) return unauthorized();
  return handle("bunsho", readDoc);
}

type B = { action?: string; id?: string; text?: string; name?: string; [k: string]: unknown };

export async function POST(req: NextRequest) {
  const op = await operator();
  if (!op) return unauthorized();
  const b = await body<B>(req);
  if (!b) return NextResponse.json({ error: "リクエストが不正です" }, { status: 400 });
  const id = typeof b.id === "string" ? b.id : "";
  return handle("bunsho", async () => {
    switch (b.action) {
      case "report": return { item: await saveReport(b, op) };
      case "delete-report": return deleteReport(id, op);
      case "comment": return { item: await addComment(id, String(b.text ?? ""), op) };
      case "read": return { item: await markRead(id, op) };
      case "folder": return addFolder(String(b.name ?? ""));
      case "delete-folder": return removeFolder(String(b.name ?? ""));
      case "file": return { item: await registerFile(b, op) };
      case "link": return { item: await registerLink(b, op) };
      case "delete-file": return deleteFile(id, op);
      default: throw new MasterError("不明な操作です");
    }
  });
}
