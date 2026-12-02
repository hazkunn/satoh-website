import { NextRequest } from "next/server";
import { handle, operator, unauthorized } from "@/lib/portal/operator";
import { getModelCodesForSlug, getSearchIndex } from "@/lib/inventory";
import { getStockData } from "@/lib/loadInventory";

// Catalogue search for the 見積 / 単価 item pickers: one hit per (product, model).
export async function GET(req: NextRequest) {
  if (!(await operator())) return unauthorized();
  const terms = (req.nextUrl.searchParams.get("q") || "").toLowerCase().split(/\s+/).filter(Boolean);
  return handle("items", async () => {
    if (!terms.length) return { items: [] };
    const stock = await getStockData();
    const qty = new Map(stock.items.map((i) => [`${i.slug}::${i.model}`, i.stock]));
    const out: { slug: string; model: string; name: string; maker: string; stock: number | null }[] = [];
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
