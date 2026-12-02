"use client";

// Search the catalogue (品番・品名・メーカー) and pick an item; Enter with no hit adds the text as a free item.
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/portal/ui";

export type PickedItem = { slug?: string; model: string; name: string; maker: string; stock?: number | null };

export default function ItemPicker({ onPick, placeholder = "品番・品名・メーカーで検索して追加" }: { onPick: (it: PickedItem) => void; placeholder?: string }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<PickedItem[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const list = q.trim() ? hits : [];
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const s = q.trim();
    if (!s) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      setBusy(true);
      fetch(`/api/portal/items?q=${encodeURIComponent(s)}`, { signal: ctl.signal })
        .then((r) => r.json()).then((d) => setHits(d.items || [])).catch(() => {}).finally(() => setBusy(false));
    }, 200);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q]);

  useEffect(() => {
    const f = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", f);
    return () => document.removeEventListener("mousedown", f);
  }, []);

  const pick = (it: PickedItem) => { onPick(it); setQ(""); setHits([]); setOpen(false); };
  const free = () => q.trim() && pick({ model: q.trim(), name: "", maker: "" });

  return (
    <div ref={box} className="relative">
      <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (list[0]) pick(list[0]); else free(); } }}
        placeholder={placeholder}
        className="w-full rounded-lg border border-line bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-ai" />
      {open && q.trim() && (
        <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-80 overflow-y-auto rounded-xl border border-line bg-white shadow-xl">
          {list.map((h) => (
            <button key={`${h.slug}::${h.model}`} type="button" onClick={() => pick(h)}
              className="flex w-full items-center gap-3 border-b border-line/60 px-3 py-2 text-left text-sm hover:bg-blue-50">
              <span className="font-num font-bold text-ai">{h.model || "—"}</span>
              <span className="flex-1 truncate">{h.name}</span>
              <span className="text-xs text-muted">{h.maker}</span>
              {h.stock != null && <span className="font-num text-xs text-muted">在庫 {h.stock}</span>}
            </button>
          ))}
          {!busy && list.length === 0 && <p className="px-3 py-2 text-xs text-muted">カタログに該当なし</p>}
          <button type="button" onClick={free} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-muted hover:bg-steel">
            <Icon name="plus" className="h-4 w-4" />「{q.trim()}」をマスタ外の品目として追加
          </button>
        </div>
      )}
    </div>
  );
}
