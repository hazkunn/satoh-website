import { NextRequest } from "next/server";
import { handle, operator, unauthorized } from "@/lib/portal/operator";
import { getModelCodesForSlug, getSearchIndex } from "@/lib/inventory";
import { getStockData } from "@/lib/loadInventory";
import { MANUAL_SLUG } from "@/lib/shiire/types";

// Catalogue search for the 見積 / 単価 item pickers: one hit per (product, model).
export async function GET(req: NextRequest) {
  if (!(await operator())) return unauthorized();
  const terms = (req.nextUrl.searchParams.get("q") || "").toLowerCase().split(/\s+/).filter(Boolean);
  return handle("items", async () => {
    if (!terms.length) return { items: [] };
    const stock = await getStockData();
    const qty = new Map(stock.items.map((i) => [`${i.slug}::${i.model}`, i.stock]));
    const out: { slug: string; model: string; name: string; maker: string; stock: number | null; manual?: boolean }[] = [];
    // 手入力商品 (new items registered by hand) first: they are not in the catalogue index
    for (const i of stock.items) {
      if (i.slug !== MANUAL_SLUG) continue;
      const hay = `${i.model} ${i.name ?? ""} ${i.maker ?? ""}`.toLowerCase();
      if (terms.every((t) => hay.includes(t))) {
        out.push({ slug: i.slug, model: i.model, name: i.name || i.model, maker: i.maker || "", stock: i.stock, manual: true });
        if (out.length >= 40) return { items: out };
      }
    }
    for (const p of getSearchIndex().products) {
      const all = p.models.length ? p.models : getModelCodesForSlug(p.slug);
      const models = all.length ? all : [""];
      for (const m of models) {
        const hay = `${m} ${p.name} ${p.maker} ${p.series} ${p.category}`.toLowerCase();
        if (terms.every((t) => hay.includes(t))) {
          out.push({ slug: p.slug, model: m, name: p.name, maker: p.maker, stock: qty.get(`${p.slug}::${m}`) ?? null });
          if (out.length >= 40) return { items: out };
        }
      }
    }
    return { items: out };
  });
}
