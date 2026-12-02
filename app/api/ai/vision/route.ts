import { NextRequest } from "next/server";
import { cleanMessages, rateLimit } from "@/lib/aiGuard";
import { renderForVision } from "@/lib/productKnowledge";

// ── Configuration ──────────────────────────────────────────────
const VISION_API_URL =
  process.env.AI_VISION_API_URL ||
  process.env.AI_API_URL ||
  "https://api.deepseek.com/chat/completions";
const VISION_API_KEY =
  process.env.AI_VISION_API_KEY || process.env.AI_API_KEY || "";
// NOTE: this MUST be a multimodal (vision) model. On DeepSeek only
// "deepseek-flash" (V4.1 Flash) accepts images; "deepseek-v4-pro" is
// text-only and returns HTTP 400 when a customer uploads an image.
// If VISION_MODEL fails, we retry with VISION_FALLBACK_MODEL before giving up.
const VISION_MODEL =
  process.env.AI_VISION_MODEL || "deepseek-flash";
const VISION_FALLBACK_MODEL =
  process.env.AI_VISION_FALLBACK_MODEL || "deepseek-flash";

// ── Contact-info detection (reused from /api/ai) ────────────────
type FlatMessage = { role: string; content: string };

type InquiryData = {
  company: string;
  name: string;
  email: string;
  phone: string;
};

function detectInquiryData(messages: FlatMessage[]): InquiryData | null {
  const userText = messages
    .filter((m) => m.role === "user")
    .map((m) => (typeof m.content === "string" ? m.content : ""))
    .join("\n");
  if (!userText.trim()) return null;
  const emailMatch = userText.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
  const phoneMatch = userText.match(/(\d{2,4}[-\s]\d{2,4}[-\s]\d{2,4}|\d{10,11})/);
  if (!emailMatch && !phoneMatch) return null;
  const companyMatch = userText.match(/(?:会社|企業|法人|会社名)[:\s]*[「『]*([^\s「『」』,，。]+)[」』]?/);
  const nameMatch = userText.match(/(?:名前|氏名|お名前)[:\s]*[「『]*([^\s「『」』,，。]+)[」』]?/);
  const simpleNameMatch = userText.match(/([^\s]{2,8})\s*(?:です|と申します|といいます)/);
  return {
    company: companyMatch ? companyMatch[1] : "",
    name: nameMatch ? nameMatch[1] : simpleNameMatch ? simpleNameMatch[1] : "",
    email: emailMatch ? emailMatch[0] : "",
    phone: phoneMatch ? phoneMatch[1].replace(/\s/g, "-") : "",
  };
}

function guessSubject(messages: FlatMessage[]): string {
  const ut = messages.filter((m) => m.role === "user").map((m) => (typeof m.content === "string" ? m.content : "")).join(" ").toLowerCase();
  if (ut.includes("見積") || ut.includes("価格") || ut.includes("料金")) return "お見積もりについて";
  if (ut.includes("在庫") || ut.includes("ありますか") || ut.includes("あるか")) return "在庫について";
  if (ut.includes("サービス") || ut.includes("修理") || ut.includes("保守")) return "サービスについて";
  if (ut.includes("製品") || ut.includes("商品") || ut.includes("型番")) return "製品について";
  return "その他";
}

function buildInquiryUrl(data: InquiryData, messages: FlatMessage[]): string {
  const p: string[] = [];
  if (data.company) p.push(`company=${encodeURIComponent(data.company)}`);
  if (data.name) p.push(`name=${encodeURIComponent(data.name)}`);
  if (data.email) p.push(`email=${encodeURIComponent(data.email)}`);
  if (data.phone) p.push(`phone=${encodeURIComponent(data.phone)}`);
  p.push(`subject=${encodeURIComponent(guessSubject(messages))}`);
  const ut = messages.filter((m) => m.role === "user").map((m) => (typeof m.content === "string" ? m.content : "")).join(" / ");
  p.push(`message=${encodeURIComponent(ut.slice(0, 300))}`);
  return `/inquiry?${p.join("&")}`;
}

function encodeSSE(data: string, event?: string): string {
  let msg = "";
  if (event) msg += `event: ${event}\n`;
  for (const line of data.split("\n")) msg += `data: ${line}\n`;
  msg += "\n";
  return msg;
}

export async function POST(request: NextRequest) {
  try {
    const wait = rateLimit(request, "vision");
    if (wait) {
      return new Response(encodeSSE(JSON.stringify({ error: `リクエストが多すぎます。${wait}秒後にもう一度お試しください。` })), {
        status: 429,
        headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "Retry-After": String(wait) },
      });
    }
    const body = await request.json().catch(() => null);
    const messages = cleanMessages(body?.messages);

    if (typeof messages === "string") {
      return new Response(encodeSSE(JSON.stringify({ error: messages })), {
        status: 400,
        headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" },
      });
    }

    // Flatten messages for inquiry detection
    const flatMessages: FlatMessage[] = messages.map((m: { role: string; content: unknown }) => ({
      role: m.role,
      content: typeof m.content === "string"
        ? m.content
        : Array.isArray(m.content)
          ? m.content.filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join(" ")
          : "",
    }));

    // ── Vision-aware system prompt ──────────────────────────────────
    // The vision model is small, so the prompt must be strict & brief.
    // The "naming variation" block is the key addition: it teaches the AI
    // that customers call products by many different names (e.g. "steel
    // thing with a nipple" → grease nipple), so it can still pick the right
    // SEARCH_KEYWORDS even when the customer's word doesn't match our
    // catalog name.
    const systemPrompt = [
      "あなたは「サトー産業」（愛媛県四国中央市の産業資材・設備機器の総合商社）のAIアシスタントです。",
      "お客様が画像をアップロードした場合、その画像から製品を識別し、当社の在庫検索ページへ案内するのがあなたの役割です。",
      "",
      "【当社の実際の在庫品（これら以外は在庫にありません）】",
      renderForVision(),
      "",
      "【呼び方の扱い（重要）】",
      "上記の「呼び方」は例示であり、網羅ではありません。お客様がこれと違う言葉や曖昧な表現（「グリスガンの部品」「鉄の注油口」「あの注油するやつ」「some kind of fitting」「steel thing」など）を使っても、形状・材質・用途がいずれかの在庫品に一致すれば、その品目として扱い SEARCH_KEYWORDS: を出力してください。言葉が違うだけで「在庫なし」としないでください。在庫なしとするのは、写真の物体自体がどの在庫カテゴリーにも該当しない場合のみです。",
      "",
      "【絶対ルール（厳守）】",
      "1. 画像に対しては最大2文以内で簡潔に反応し、すぐに SEARCH_KEYWORDS: を1行で出力する。",
      "2. 外部メーカー・他社を決して推薦しない。絶対に「メーカーに問い合わせて」と言わない。",
      "3. 当社の在庫品のいずれかに該当しそうな場合は、該当品目の検索キーワードを SEARCH_KEYWORDS: に出力する。形状が判別できる場合は汎用キーワードに属性キーワードを付ける（例: グリスニップル B型）。",
      "4. どの在庫品にも該当しない場合は「当社の在庫には該当する商品が見つかりませんでした。担当者に確認いたします」と伝え、連絡先を聞く。SEARCH_KEYWORDS: は出力しない。",
      "5. 型番・ブランド名が不明でも、形状・材質・用途から在庫品を推測して SEARCH_KEYWORDS: を出力する。",
      "6. 詳細な製品分析・規格解説・メーカー解説は一切書かない。",
      "7. お客様から連絡先をもらったら INQUIRY_FILL: を出力する。",
      "",
      "【お客様の呼び方のバリエーション（重要）】",
      "お客様は製品をカタログ名と全く異なる呼び方をすることがあります。上記在庫品の「呼び方」欄を参考に、形状・材質・用途から当社の正式品目を推測してください。曖昧な表現（「steel の何か」「金属の何か」など）でも画像優先で上記在庫品のいずれかに帰着させてください。どうしても該当しない場合のみ在庫なしとして連絡先を聞いてください。",
      "",
      "【出力形式】",
      "良い例（簡潔→SEARCH_KEYWORDS）:",
      "「写真はグリスニップルに見えます。在庫を確認します。",
      "SEARCH_KEYWORDS: グリスニップル」",
      "良い例（お客様の曖昧な呼び方から推測）:",
      "（お客様: 「steel の何かって感じです」）",
      "「写真の形状とねじ部から、グリスニップルと思われます。在庫を確認します。",
      "SEARCH_KEYWORDS: グリスニップル」",
      "良い例（在庫に該当しない）:",
      "「恐れ入りますが、こちらは当社の在庫品には該当しないようです。担当者に確認いたしますので、ご連絡先をお知らせいただけますか？」",
      "",
      "悪い例（絶対にしない）:",
      "- 外部メーカーの型番や詳細を書く",
      "- 「メーカーに直接お問い合わせください」（最悪）",
      "- 長い製品分析・規格解説を書く",
      "- 画像に写っていない架空の情報をでっち上げる",
      "- 該当する在庫品があるのに SEARCH_KEYWORDS: を出さない",
    ].join("\n");

    const apiMessages = [
      { role: "system", content: systemPrompt },
      ...messages,
    ];

    // ── Call upstream vision API with streaming ──────────────────
    // Try VISION_MODEL first; if it returns non-2xx (e.g. a text-only model
    // rejects the image with HTTP 400), retry once with VISION_FALLBACK_MODEL
    // before surfacing an error. The client only ever sees one stream.
    let upstreamResponse = await fetch(VISION_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${VISION_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: VISION_MODEL, messages: apiMessages, stream: true }),
    });

    if (!upstreamResponse.ok) {
      console.error(
        `Vision model "${VISION_MODEL}" returned ${upstreamResponse.status}, trying fallback "${VISION_FALLBACK_MODEL}"...`
      );
      // Drain the error body so the socket can be reused.
      await upstreamResponse.text().catch(() => {});
      upstreamResponse = await fetch(VISION_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${VISION_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ model: VISION_FALLBACK_MODEL, messages: apiMessages, stream: true }),
      });
    }

    if (!upstreamResponse.ok) {
      const errText = await upstreamResponse.text().catch(() => "");
      return new Response(encodeSSE(JSON.stringify({
        error: "Vision API error: " + upstreamResponse.status,
        detail: errText.slice(0, 500),
      })), {
        status: upstreamResponse.status,
        headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" },
      });
    }

    // ── Stream upstream SSE to client, collect full response ─────
    let fullContent = "";
    const upstreamReader = upstreamResponse.body?.getReader();
    if (!upstreamReader) throw new Error("Upstream response has no body");

    const decoder = new TextDecoder();
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        let buffer = "";

        while (true) {
          const { done, value } = await upstreamReader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n\n");
          buffer = parts.pop() || "";

          for (const part of parts) {
            if (!part.trim()) continue;
            controller.enqueue(encoder.encode(part + "\n\n"));

            const dataLine = part.split("\n").find((l) => l.startsWith("data: "));
            if (!dataLine) continue;
            const jsonStr = dataLine.slice(6).trim();
            if (jsonStr === "[DONE]") continue;

            try {
              const parsed = JSON.parse(jsonStr);
              const delta = parsed.choices?.[0]?.delta;
              if (delta?.content) fullContent += delta.content;
            } catch { /* ignore parse errors */ }
          }
        }

        // Process remaining buffer
        if (buffer.trim()) {
          controller.enqueue(encoder.encode(buffer + "\n\n"));
          const dataLine = buffer.split("\n").find((l) => l.startsWith("data: "));
          if (dataLine) {
            const jsonStr = dataLine.slice(6).trim();
            if (jsonStr !== "[DONE]") {
              try {
                const p = JSON.parse(jsonStr);
                if (p.choices?.[0]?.delta?.content) fullContent += p.choices[0].delta.content;
              } catch {}
            }
          }
        }

        // ── Extract SEARCH_KEYWORDS → search inventory → redirect ──
        let redirectUrl: string | null = null;
        const kwMatch = fullContent.match(/SEARCH_KEYWORDS:\s*(.+?)(?:\n|$)/i);

        if (kwMatch) {
          const keywords = kwMatch[1].trim();
          try {
            const searchRes = await fetch(
              `${request.nextUrl.origin}/api/ai/search`,
              { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: keywords }) }
            );
            const searchData = await searchRes.json();
            if (searchData.results?.length > 0) {
              redirectUrl = `/inventory?search=${encodeURIComponent(keywords)}`;
            } else {
              // Fallback: try each word
              const words = keywords.split(/[\s,、]+/).filter(Boolean);
              for (const word of words) {
                const wr = await fetch(
                  `${request.nextUrl.origin}/api/ai/search`,
                  { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: word }) }
                );
                const wd = await wr.json();
                if (wd.results?.length > 0) {
                  redirectUrl = `/inventory?search=${encodeURIComponent(keywords)}`;
                  break;
                }
              }
            }
          } catch { /* search failed silently */ }
        }

        // Fallback: INQUIRY_FILL
        if (!redirectUrl) {
          const im = fullContent.match(/INQUIRY_FILL:(\/[^\s]*)/);
          const id = detectInquiryData(flatMessages);
          if (im && id) redirectUrl = im[1];
          else if (id) redirectUrl = buildInquiryUrl(id, flatMessages);
        }

        if (redirectUrl) {
          controller.enqueue(encoder.encode(`event: redirect\ndata: ${redirectUrl}\n\n`));
        }
        controller.enqueue(encoder.encode("event: done\ndata: [DONE]\n\n"));
        controller.close();
      },
    });

    return new Response(stream, {
      headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" },
    });
  } catch (error) {
    console.error("Vision API error:", error);
    return new Response(encodeSSE(JSON.stringify({ error: "画像認識サービスでエラーが発生しました。" })), {
      status: 500,
      headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" },
    });
  }
}

