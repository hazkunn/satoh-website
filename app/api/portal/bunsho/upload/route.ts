import { NextRequest } from "next/server";
import { handle, operator, unauthorized } from "@/lib/portal/operator";
import { deleteFromR2, joinR2Objects, listObjects, uploadToR2 } from "@/lib/r2";
import { MasterError } from "@/lib/master/store";
import { FILE_PREFIX, newFileKey } from "@/lib/bunsho/store";
import { FILE_MAX, SERVER_UPLOAD_MAX } from "@/lib/bunsho/types";

export const runtime = "nodejs";
export const maxDuration = 300; // joining a 200MB file takes a while

// Everything goes through this server (no browser → R2 traffic, so the bucket needs no CORS rule).
// The file is registered afterwards with POST /api/portal/bunsho {action:"file"}.
//   multipart {file}                          → small file (≤ SERVER_UPLOAD_MAX) stored directly → {key}
//   JSON {action:"start", name, size}         → {id, key, chunkSize}
//   multipart {id, index, chunk}              → chunk stored as a temp object
//   JSON {action:"finish", id, key, count, type} → chunks joined into `key` (R2 multipart), temps removed → {key}
//   JSON {action:"abort", id, count}          → temps removed

const TMP = `${FILE_PREFIX}_tmp/`;
const ID = /^[a-z0-9]{10,40}$/;
const MAX_CHUNKS = Math.ceil(FILE_MAX / SERVER_UPLOAD_MAX);
const tmpKey = (id: string, i: number) => `${TMP}${id}/${String(i).padStart(4, "0")}`;
const checkId = (v: unknown) => {
  if (typeof v !== "string" || !ID.test(v)) throw new MasterError("アップロードIDが不正です");
  return v;
};
const checkCount = (v: unknown) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > MAX_CHUNKS) throw new MasterError("分割数が不正です");
  return n;
};
const removeTemps = (id: string, count: number) =>
  Promise.all(Array.from({ length: count }, (_, i) => deleteFromR2(tmpKey(id, i)).catch(() => undefined)));

// Best effort: drop temp chunks of uploads abandoned more than a day ago (id starts with a base36 timestamp).
async function sweepStale() {
  const objs = await listObjects(TMP).catch(() => []);
  const old = Date.now() - 24 * 3600 * 1000;
  await Promise.all(objs.map((o) => {
    const key = o.key;
    const t = parseInt(key.slice(TMP.length, TMP.length + 8), 36);
    return Number.isFinite(t) && t < old ? deleteFromR2(key).catch(() => undefined) : undefined;
  }));
}

export async function POST(req: NextRequest) {
  if (!(await operator())) return unauthorized();
  return handle("bunsho-upload", async () => {
    if ((req.headers.get("content-type") || "").startsWith("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (file instanceof File) {
        if (file.size > SERVER_UPLOAD_MAX) throw new MasterError("ファイルが大きすぎます");
        const key = newFileKey(file.name);
        await uploadToR2(key, Buffer.from(await file.arrayBuffer()), file.type || "application/octet-stream");
        return { key };
      }
      const chunk = form.get("chunk");
      if (!(chunk instanceof File) || !chunk.size || chunk.size > SERVER_UPLOAD_MAX) throw new MasterError("データが不正です");
      const id = checkId(form.get("id"));
      const index = Number(form.get("index"));
      if (!Number.isInteger(index) || index < 0 || index >= MAX_CHUNKS) throw new MasterError("分割番号が不正です");
      await uploadToR2(tmpKey(id, index), Buffer.from(await chunk.arrayBuffer()), "application/octet-stream");
      return { ok: true };
    }

    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    switch (b?.action) {
      case "start": {
        const name = typeof b.name === "string" ? b.name.trim() : "";
        const size = Number(b.size);
        if (!name) throw new MasterError("ファイル名が不正です");
        if (!size || size > FILE_MAX) throw new MasterError("ファイルサイズは200MBまでです");
        await sweepStale();
        const id = Date.now().toString(36).padStart(8, "0") + Math.random().toString(36).slice(2, 12);
        return { id, key: newFileKey(name), chunkSize: SERVER_UPLOAD_MAX };
      }
      case "finish": {
        const id = checkId(b.id), count = checkCount(b.count);
        const key = typeof b.key === "string" ? b.key : "";
        if (!/^portal\/bunsho\/\d+-[a-z0-9]+-/.test(key) || key.includes("..")) throw new MasterError("ファイルが不正です");
        const type = typeof b.type === "string" && b.type ? b.type.slice(0, 100) : "application/octet-stream";
        try {
          await joinR2Objects(Array.from({ length: count }, (_, i) => tmpKey(id, i)), key, type);
        } finally {
          await removeTemps(id, count);
        }
        return { key };
      }
      case "abort":
        await removeTemps(checkId(b.id), checkCount(b.count));
        return { ok: true };
      default:
        throw new MasterError("リクエストが不正です");
    }
  });
}
