import type { ProductCategoryKnowledge } from "../types";

export const reliefNipple: ProductCategoryKnowledge = {
  id: "relief-nipple",
  catalogName: "リリーフニップル",
  catalogNameEn: "relief nipple",
  maker: "フローバル（Floral）",
  definition: "過圧を自動的に逃がす安全弁付きの給脂継手。",
  aliases: [
    "リリーフニップル", "安全弁付きニップル", "圧力逃がしニップル", "逃し弁継手",
    "relief nipple", "pressure relief fitting",
  ],
  visualSignature: "グリスニップルに似るが本体がやや太く弁室がある。六角ボディ＋ねじ部。",
  genericKeyword: "リリーフニップル",
  attributes: [],
  disambiguation:
    "グリスニップルより太く内部に逃し弁がある。ねじサイズは写真から判別不可能。",
  exactModelCues: ["NRN-"],
};
