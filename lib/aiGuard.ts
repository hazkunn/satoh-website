import type { NextRequest } from "next/server";

// Guard for the public chatbot routes (/api/ai, /api/ai/vision).
// They are open to anyone, so: clean the messages (no client "system" role,
// size caps) and a best-effort per-IP rate limit (per server instance).

const MAX_MESSAGES = 30;
const MAX_TEXT = 8000; // chars per text part
const MAX_TOTAL_TEXT = 60000; // client caps the whole chat at 50k
const MAX_IMAGES = 2;
const MAX_IMAGE_URL = 7_000_000; // ~5MB image as base64 data URL

type Part = { type: string; text?: string; image_url?: { url?: string } };
export type ChatMsg = { role: "user" | "assistant"; content: string | Part[] };

export function cleanMessages(raw: unknown): ChatMsg[] | string {
  if (!Array.isArray(raw) || raw.length === 0) return "messages array is required";
  const msgs = raw.slice(-MAX_MESSAGES);
  // keep only the newest MAX_IMAGES images; older ones are dropped, not refused
  let skipImages = Math.max(0, msgs.reduce((n: number, m) =>
    n + (Array.isArray(m?.content) ? m.content.filter((p: Part) => p?.type === "image_url").length : 0), 0) - MAX_IMAGES);
  let total = 0;
  const out: ChatMsg[] = [];
  for (const m of msgs) {
    const role = m?.role === "assistant" ? "assistant" : m?.role === "user" ? "user" : null;
    if (!role) continue;
    if (typeof m.content === "string") {
      const t = m.content.slice(0, MAX_TEXT);
      total += t.length;
      out.push({ role, content: t });
    } else if (Array.isArray(m.content)) {
      const parts: Part[] = [];
      for (const p of m.content as Part[]) {
        if (p?.type === "text" && typeof p.text === "string") {
          const t = p.text.slice(0, MAX_TEXT);
          total += t.length;
          parts.push({ type: "text", text: t });
        } else if (p?.type === "image_url" && role === "user" && typeof p.image_url?.url === "string") {
          const url = p.image_url.url;
          if (!/^data:image\/(png|jpe?g|webp|gif);base64,/.test(url)) return "unsupported image";
          if (url.length > MAX_IMAGE_URL) return "image too large";
          if (skipImages > 0) { skipImages--; continue; }
          parts.push({ type: "image_url", image_url: { url } });
        }
      }
      if (parts.length) out.push({ role, content: parts });
    }
  }
  // over the text budget → drop the oldest messages
  while (total > MAX_TOTAL_TEXT && out.length > 1) {
    const m = out.shift()!;
    total -= typeof m.content === "string" ? m.content.length
      : m.content.reduce((n, p) => n + (p.text?.length || 0), 0);
  }
  if (!out.length || out[out.length - 1].role !== "user") return "last message must be from the user";
  return out;
}

const hits = new Map<string, number[]>();
const WINDOW = 60_000;
const PER_MIN = 15;
const DAY = 86_400_000;
const PER_DAY = 300;

/** Returns null when allowed, otherwise seconds to wait. */
export function rateLimit(req: NextRequest, bucket: string): number | null {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "?";
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < DAY);
  const recent = list.filter((t) => now - t < WINDOW);
  if (recent.length >= PER_MIN) return Math.ceil((WINDOW - (now - recent[0])) / 1000);
  if (list.length >= PER_DAY) return Math.ceil((DAY - (now - list[0])) / 1000);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > DAY) hits.delete(k);
  }
  return null;
}
