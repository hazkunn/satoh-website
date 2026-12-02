import type { ProductCategoryKnowledge } from "../types";

export const ringJoint: ProductCategoryKnowledge = {
  id: "ring-joint",
  catalogName: "BCリング継手",
  catalogNameEn: "BC ring joint",
  maker: "フローバル（Floral）",
  definition: "銅管用の圧縮式ユニオン継手。リング玉（フェルール）を挟んで管を締め付けて密封する。",
  aliases: [
    "リング継手", "BC", "ユニオン", "銅管継手", "フレア継手", "圧縮継手",
    "片口継手", "両口継手", "brass fitting", "copper pipe joint", "ring union",
  ],
  visualSignature: "黄銅製、六角ボディ、内部にリング玉が入る圧縮式管継手。片口は片側ねじ＋片側管、両口は両側管。",
  genericKeyword: "リング継手",
  attributes: [
    {
      name: "タイプ",
      determinableByPhoto: true,
      options: [
        { label: "片口（片側ねじ＋片側管）", cue: "片方がねじ、片方が管挿入部", keyword: "片口" },
        { label: "両口（両側管）", cue: "両方とも管挿入部", keyword: "両口" },
      ],
    },
  ],
  disambiguation:
    "グリスニップル等より大きく管接続用。ねじサイズ・管外径は判別困難。",
  exactModelCues: ["RUO-", "RUW-"],
};
