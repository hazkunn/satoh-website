import type { ProductCategoryKnowledge } from "../types";

export const wedgeBelt: ProductCategoryKnowledge = {
  id: "wedge-belt",
  catalogName: "狭角Vベルト",
  catalogNameEn: "wedge belt",
  maker: "三ツ星（Mitsuboshi）",
  definition: "標準Vベルトより狭い角度で高い許容張力のVベルト。RMAIP規格準拠。",
  aliases: [
    "狭角ベルト", "狭角Vベルト", "3V", "5V", "narrow V-belt", "パワーベルト",
  ],
  visualSignature: "Vベルトに似るが断面がより狭く高い。印刷型番が 3V または 5V + 数字。",
  genericKeyword: "狭角Vベルト",
  attributes: [
    {
      name: "形番",
      determinableByPhoto: true,
      options: [
        { label: "3V形", cue: "細め。型番が 3V + 数字", keyword: "3V" },
        { label: "5V形", cue: "太め。型番が 5V + 数字", keyword: "5V" },
      ],
    },
  ],
  disambiguation:
    "標準Vベルト（A/B形）と違い型番が 3V/5V+数字。外周長さは判別不可能だが印刷型番が読めれば型番で検索。",
  exactModelCues: ["3V", "5V"],
};
