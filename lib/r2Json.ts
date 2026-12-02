import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { NodeHttpHandler } from "@smithy/node-http-handler";
import type { SecureVersion } from "node:tls";
import https from "node:https";

const NoSuchKeyErrorNames = new Set(["NoSuchKey", "NotFound"]);

// R2 is S3-compatible. Configuration follows Cloudflare's official
// aws-sdk-js-v3 guide: https://developers.cloudflare.com/r2/examples/aws-sdk-js-v3/
//
// Vercel production previously failed with BOTH:
//   - FetchHttpHandler -> "TypeError: fetch failed"
//   - SDK default handler on Node 20.20.2 -> "write EPROTO ... SSL alert number 40"
// Root cause was Node 20's OpenSSL + keepAlive/reused TLS socket handling
// against R2 on Vercel's Lambda (iad1). Fix:
//   1. Pin Node to 22.x (engines in package.json) — newer OpenSSL.
//   2. Use NodeHttpHandler with an explicit https.Agent and standard retries.
//      This is the recommended stable transport for Node serverless (not fetch).
// WARNING: Do NOT remove the requestHandler below. A bare S3Client regresses
// production to "SSL alert number 40" again — this happened with commit 9718b56.
let cached: S3Client | null = null;
export function getR2Client() {
  if (cached) return cached;
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Missing R2 credentials. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY in your Vercel env (Production) and .env.local"
    );
  }

  const requestHandler = new NodeHttpHandler({
    httpsAgent: new https.Agent({
      keepAlive: true,
      maxSockets: 50,
      keepAliveMsecs: 1000,
      // R2's edge negotiates TLS 1.2+ with Cloudflare's supported suites.
      // Explicitly requiring >= 1.2 avoids older cipher negotiation that some
      // serverless runtimes pick by default.
      minVersion: "TLSv1.2" as SecureVersion,
    }),
    connectionTimeout: 5000,
    socketTimeout: 10000,
  });

  cached = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
    requestHandler,
    retryMode: "standard",
    maxAttempts: 3,
  });
  return cached;
}

export const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME || "satoh-website";

/**
 * R2 only stores DYNAMIC operational data — i.e. stock counts.
 *
 * Static catalog content (name, category, description, models, specifications)
 * lives in the codebase (`lib/inventory.ts`) because it is curated per
 * product-type and rarely changes. Specs for a pump ≠ specs for a bearing,
 * so they must not be forced into a single generic R2 schema.
 *
 * Stock is stored PER-MODE (slug + model code) so that e.g.
 * "mitsuboshi-v-belt-a" / "A19" has its own stock count.
 * This shape MUST stay in sync with lib/localStock.ts.
 */
export const STOCK_KEY = "inventory/stock.json";

export type StockItem = {
  slug: string;
  model: string;
  stock: number;
  /** only for 手入力商品 (slug "manual"), which have no catalogue entry */
  name?: string;
  maker?: string;
};

export type StockData = {
  version: number;
  updatedAt: string;
  items: StockItem[];
};

export async function readStockJson(): Promise<StockData> {
  const client = getR2Client();
  const command = new GetObjectCommand({
    Bucket: R2_BUCKET_NAME,
    Key: STOCK_KEY,
  });

  let body: string;
  try {
    const response = await client.send(command);
    body = await response.Body!.transformToString("utf-8");
  } catch (err: unknown) {
    // If the object doesn't exist yet, return an empty stock document
    // instead of crashing the API. This lets the app boot cleanly on a
    // fresh R2 bucket before any stock has been seeded.
    const name = (err as { name?: string; Code?: string }).name ?? (err as { Code?: string }).Code;
    if (name && NoSuchKeyErrorNames.has(name)) {
      return { version: 2, updatedAt: new Date().toISOString(), items: [] };
    }
    throw err;
  }

  return normalizeStock(JSON.parse(body) as StockData);
}

/** Normalize v1 (slug-only) → v2 by defaulting missing model to "". */
export function normalizeStock(parsed: StockData): StockData {
  if (parsed.version < 2 || !parsed.items.every((i) => "model" in i)) {
    parsed.version = 2;
    parsed.items = parsed.items.map((i) => ({
      ...i,
      slug: i.slug,
      model: (i as { model?: string }).model ?? "",
      stock: i.stock,
    }));
  }
  return parsed;
}

export async function writeStockJson(data: StockData): Promise<void> {
  const client = getR2Client();
  const command = new PutObjectCommand({
    Bucket: R2_BUCKET_NAME,
    Key: STOCK_KEY,
    Body: JSON.stringify(data),
    ContentType: "application/json",
  });
  await client.send(command);
}
/** Read any JSON document from R2; returns `fallback` when the key doesn't exist yet. */
export async function readR2Json<T>(key: string, fallback: T): Promise<T> {
  try {
    const res = await getR2Client().send(new GetObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }));
    return JSON.parse(await res.Body!.transformToString("utf-8")) as T;
  } catch (err: unknown) {
    const name = (err as { name?: string; Code?: string }).name ?? (err as { Code?: string }).Code;
    if (name && NoSuchKeyErrorNames.has(name)) return fallback;
    throw err;
  }
}

/** Write any JSON document to R2. */
export async function writeR2Json(key: string, data: unknown): Promise<void> {
  await getR2Client().send(
    new PutObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key, Body: JSON.stringify(data), ContentType: "application/json" }),
  );
}
