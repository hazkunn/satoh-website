import {
  S3Client, PutObjectCommand, GetObjectCommand, ListObjectsV2Command, DeleteObjectCommand,
  CreateMultipartUploadCommand, UploadPartCommand, CompleteMultipartUploadCommand, AbortMultipartUploadCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NodeHttpHandler } from "@smithy/node-http-handler";
import type { SecureVersion } from "node:tls";
import https from "node:https";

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
// WARNING: Do NOT remove the requestHandler below. A bare S3Client (the
// @smithy/node-http-handler default) regresses production to "SSL alert
// number 40" again — this happened once with commit 9718b56.
function getR2Client() {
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

  return new S3Client({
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
}

export const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME || "satoh-website";

/**
 * Upload a file (Buffer) to R2
 */
export async function uploadToR2(
  key: string,
  body: Buffer,
  contentType: string
) {
  const client = getR2Client();
  const command = new PutObjectCommand({
    Bucket: R2_BUCKET_NAME,
    Key: key,
    Body: body,
    ContentType: contentType,
  });
  return client.send(command);
}

/**
 * Generate a presigned URL for uploading directly from the browser
 * @param key The object key (path in the bucket)
 * @param contentType The MIME type of the file
 * @param expiresIn Seconds until the URL expires (default: 3600 = 1 hour)
 */
export async function getPresignedUploadUrl(
  key: string,
  contentType: string,
  expiresIn = 3600
) {
  const client = getR2Client();
  const command = new PutObjectCommand({
    Bucket: R2_BUCKET_NAME,
    Key: key,
    ContentType: contentType,
  });
  return getSignedUrl(client, command, { expiresIn });
}

/**
 * Generate a presigned URL for downloading/ viewing a file from R2
 * @param key The object key (path in the bucket)
 * @param expiresIn Seconds until the URL expires (default: 3600 = 1 hour)
 */
export async function getPresignedDownloadUrl(
  key: string,
  expiresIn = 3600
) {
  const client = getR2Client();
  const command = new GetObjectCommand({
    Bucket: R2_BUCKET_NAME,
    Key: key,
  });
  return getSignedUrl(client, command, { expiresIn });
}

/**
 * Get a public URL for an object in R2 (requires public bucket or custom domain)
 * Falls back to presigned URL if no public domain is configured
 */
export function getPublicUrl(key: string) {
  const publicDomain = process.env.R2_PUBLIC_DOMAIN;
  if (publicDomain) {
    return `https://${publicDomain}/${key}`;
  }
  return null;
}

/**
 * List objects in the bucket with a given prefix
 */
export async function listObjects(prefix: string) {
  const client = getR2Client();
  const command = new ListObjectsV2Command({
    Bucket: R2_BUCKET_NAME,
    Prefix: prefix,
  });
  const response = await client.send(command);
  return (response.Contents || []).map((obj) => ({
    key: obj.Key!,
    size: obj.Size!,
    lastModified: obj.LastModified!,
    etag: obj.ETag,
  }));
}

/**
 * Delete an object from R2
 */
export async function deleteFromR2(key: string) {
  const client = getR2Client();
  const command = new DeleteObjectCommand({
    Bucket: R2_BUCKET_NAME,
    Key: key,
  });
  return client.send(command);
}
/**
 * Presigned download URL that makes the browser save the object under `filename`
 * (keys are ASCII-safe, so the original Japanese name is restored here).
 */
export async function getPresignedDownloadUrlAs(key: string, filename: string, inline = false, expiresIn = 600, contentType?: string) {
  const command = new GetObjectCommand({
    Bucket: R2_BUCKET_NAME,
    Key: key,
    ResponseContentDisposition: `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(filename)}`,
    ...(contentType ? { ResponseContentType: contentType } : {}),
  });
  return getSignedUrl(getR2Client(), command, { expiresIn });
}

/** Read a whole object into memory (small objects only, e.g. upload chunks). */
export async function getR2Buffer(key: string) {
  const res = await getR2Client().send(new GetObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }));
  return Buffer.from(await res.Body!.transformToByteArray());
}

/**
 * Join objects (in order) into one object with a server-side multipart upload.
 * R2 needs every part except the last to be >= 5 MiB, so source objects are
 * buffered until a part reaches that size. No browser → R2 traffic, so no CORS needed.
 */
export async function joinR2Objects(srcKeys: string[], destKey: string, contentType: string) {
  const client = getR2Client();
  const MIN = 5 * 1024 * 1024;
  const { UploadId } = await client.send(new CreateMultipartUploadCommand({ Bucket: R2_BUCKET_NAME, Key: destKey, ContentType: contentType }));
  const parts: { ETag?: string; PartNumber: number }[] = [];
  try {
    let pending: Buffer[] = [];
    let pendingSize = 0;
    const flush = async () => {
      const PartNumber = parts.length + 1;
      const { ETag } = await client.send(new UploadPartCommand({ Bucket: R2_BUCKET_NAME, Key: destKey, UploadId, PartNumber, Body: Buffer.concat(pending) }));
      parts.push({ ETag, PartNumber });
      pending = []; pendingSize = 0;
    };
    for (const k of srcKeys) {
      const b = await getR2Buffer(k);
      pending.push(b); pendingSize += b.length;
      if (pendingSize >= MIN) await flush();
    }
    if (pendingSize) await flush();
    await client.send(new CompleteMultipartUploadCommand({ Bucket: R2_BUCKET_NAME, Key: destKey, UploadId, MultipartUpload: { Parts: parts } }));
  } catch (e) {
    await client.send(new AbortMultipartUploadCommand({ Bucket: R2_BUCKET_NAME, Key: destKey, UploadId })).catch(() => undefined);
    throw e;
  }
}
