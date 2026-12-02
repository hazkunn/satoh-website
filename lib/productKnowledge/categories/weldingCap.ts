import type { ProductCategoryKnowledge } from "../types";

export const weldingCap: ProductCategoryKnowledge = {
  id: "welding-cap",
  catalogName: "SGP突合溶接キャップ",
  catalogNameEn: "SGP welding cap",
  maker: "FKK",
  definition: "SGP鋼管の末端を密閉する突合せ溶接式のキャップ。JIS B 2311準拠。",
  aliases: [
    "溶接キャップ", "キャップ", "管キャップ", "末端キャップ", "SGP", "鋼管キャップ",
    "steel pipe cap", "end cap", "weld cap", "pipe end",
  ],
  visualSignature: "鋼管末端を塞ぐ皿形/円形の金属キャップ。黒（素地）か白（亜鉛メッキ）。",
  genericKeyword: "溶接キャップ",
  attributes: [
    {
      name: "仕上げ",
      determinableByPhoto: true,
      options: [
        { label: "黒（素地・無メッキ）", cue: "黒っぽい鉄の地肌", keyword: "SGP黒" },
        { label: "白（溶融亜鉛メッキ）", cue: "銀白色のメッキ面", keyword: "SGP白" },
      ],
    },
  ],
  disambiguation:
    "ねじ込みキャップではなく溶接式（突合せ）。呼び径（15A〜300A）は判別困難。",
  exactModelCues: ["SGPC", "SGPWC"],
};
