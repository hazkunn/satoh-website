// ============================================================
// Product photo mapping — series slug → R2 object key
// ============================================================
// Product photos live in the Cloudflare R2 bucket under "uploads/"
// and are served through the /api/files/[...key] route (which
// redirects to the R2 public/presigned URL). Keys keep the original
// Japanese filenames with spaces, so each path segment must be
// percent-encoded when embedded in a URL — the route decodes the
// catch-all params before looking the object up in R2.
//
// Series without an entry here simply render an empty placeholder
// square on the inventory page. When a new photo is uploaded
// (see docs/R2_IMAGE_UPLOAD.md), add its series slug below.

const R2_UPLOADS_PREFIX = "uploads";

/** Series slug → R2 object key of its product photo. */
const productPhotoKeys: Record<string, string> = {
  // ── グリスニップル（フローバル）─────────────────────────
  // ステンレス(SUS303)
  "floral-sus303-a": "SUSグリスニップルA形.png",
  "floral-sus303-b": "SUSグリスニップルB形.png",
  "floral-sus303-c": "SUSグリスニップルC形.png",
  "floral-sus303-pin": "SUS ピンタイプ.png",
  "floral-sus303-button": "SUS ボタンヘッド.png",
  // 黄銅生地（BC生地）
  "floral-brass-a": "BC グリスニップル A形.webp",
  "floral-brass-b": "BC グリスニップル B形.png",
  "floral-brass-c": "BC グリスニップル C形.png",
  "floral-brass-button": "BC生地ボタンヘッド.png",
  // 黄銅メッキ付
  "floral-brass-plated-a": "メッキ グリスニップル A形.png",
  "floral-brass-plated-b": "メッキ グリスニップル B形.png",
  "floral-brass-plated-c": "メッキ グリスニップル C形.png",
  "floral-brass-plated-pin": "メッキ ピンタイプ.png",
  "floral-brass-plated-button": "メッキ ボタンヘッド.png",
  // ── リリーフニップル（フローバル）───────────────────────
  "floral-relief-nipple-brass-plated": "メッキ リリーフバルブ.png",
};

/**
 * Serving URL of the product photo for a series slug, or undefined
 * when no photo has been uploaded for that series (yet).
 */
export function getProductPhotoUrl(slug: string): string | undefined {
  const file = productPhotoKeys[slug];
  if (!file) return undefined;
  const key = [R2_UPLOADS_PREFIX, file].map(encodeURIComponent).join("/");
  return `/api/files/${key}`;
}
