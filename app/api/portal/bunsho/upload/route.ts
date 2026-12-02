import { NextRequest } from "next/server";
import { handle, operator, unauthorized } from "@/lib/portal/operator";
import { getPresignedUploadUrl, uploadToR2 } from "@/lib/r2";
import { MasterError } from "@/lib/master/store";
import { newFileKey } from "@/lib/bunsho/store";
import { FILE_MAX, SERVER_UPLOAD_MAX } from "@/lib/bunsho/types";

export const runtime = "nodejs";

// Two ways in (the file is registered afterwards with POST /api/portal/bunsho {action:"file"}):
//   multipart {file}         → small files stored by the server (≤ SERVER_UPLOAD_MAX)
//   JSON {name, type, size}  → presigned PUT URL for big files (browser → R2; needs bucket CORS)
export async function POST(req: NextRequest) {
  if (!(await operator())) return unauthorized();
  return handle("bunsho-upload", async () => {
    if ((req.headers.get("content-type") || "").startsWith("multipart/form-data")) {
      const file = (await req.formData()).get("file");
      if (!(file instanceof File)) throw new MasterError("ファイルがありません");
      if (file.size > SERVER_UPLOAD_MAX) throw new MasterError("ファイルが大きすぎます");
      const key = newFileKey(file.name);
      await uploadToR2(key, Buffer.from(await file.arrayBuffer()), file.type || "application/octet-stream");
      return { key };
    }
    const b = (await req.json().catch(() => null)) as { name?: string; type?: string; size?: number } | null;
    if (!b?.name) throw new MasterError("リクエストが不正です");
    if (!b.size || b.size > FILE_MAX) throw new MasterError("ファイルサイズは200MBまでです");
    const key = newFileKey(b.name);
    return { key, url: await getPresignedUploadUrl(key, b.type || "application/octet-stream", 900) };
  });
}
