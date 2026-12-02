import type { ProductCategoryKnowledge } from "../types";

export const vBelt: ProductCategoryKnowledge = {
  id: "v-belt",
  catalogName: "Vベルト",
  catalogNameEn: "V-belt",
  maker: "三ツ星（Mitsuboshi）",
  definition: "動力伝達用の無端ゴムベルト。断面が台形でプーリーのV溝にかける。",
  aliases: [
    "Vベルト", "ベルト", "ファンベルト", "伝動ベルト", "動力ベルト", "プーリーベルト",
    "Aベルト", "Mitsuboshi belt", "三ツ星ベルト", "triangle belt",
  ],
  visualSignature: "断面が台形/三角形の長い無端ゴムベルト。印刷型番（A19, B40 等）があることが多い。",
  genericKeyword: "Vベルト",
  attributes: [
    {
      name: "形番（断面サイズ）",
      determinableByPhoto: true,
      options: [
        { label: "A形", cue: "細め。型番が A + 数字", keyword: "A形" },
        { label: "B形", cue: "太め。型番が B + 数字", keyword: "B形" },
      ],
    },
  ],
  disambiguation:
    "狭角Vベルト（3V/5V）より角度が広い（40°）。型番が A/B+数字なら標準Vベルト。外周長さは判別不可能だが印刷型番が読めれば型番で検索。",
  exactModelCues: [],
};
