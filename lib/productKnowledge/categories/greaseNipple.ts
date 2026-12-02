import type { ProductCategoryKnowledge } from "../types";

export const greaseNipple: ProductCategoryKnowledge = {
  id: "grease-nipple",
  catalogName: "グリスニップル",
  catalogNameEn: "grease nipple",
  maker: "フローバル（Floral）",
  definition: "潤滑部にグリスを注入する小さな金属継手。ねじ部と先端のボール弁注入口を持つ。",
  aliases: [
    "グリスニップル", "注油口", "注油器", "油差し", "給脂口", "グリス差し",
    "グリスガンの部品", "鉄の注油口", "注油するやつ",
    "zerk fitting", "grease fitting", "nipple fitting", "cylinder thing with thread",
    "金属の小さい継手", "steel の何か",
  ],
  visualSignature: "小さなねじ付き金属部品、六角ボディ、先端にボール弁注入口。本体は直線または角度付き。",
  genericKeyword: "グリスニップル",
  attributes: [
    {
      name: "形状（本体の曲がり角度）",
      determinableByPhoto: true,
      options: [
        { label: "A型（直形）", cue: "ねじ軸と注入口が同一直線上。B型(45°)/C型(90°)は明確に曲がっているので、曲がりが見えなければA型", keyword: "A型" },
        { label: "B型（45°）", cue: "本体が約45°に曲がっている", keyword: "B型" },
        { label: "C型（90°）", cue: "本体が約90°に曲がっている（L字）", keyword: "C型" },
        { label: "ピンタイプ", cue: "ボール弁ではなくピン式", keyword: "ピンタイプ" },
        { label: "ボタンヘッド", cue: "頭が低い丸いボタン状", keyword: "ボタンヘッド" },
      ],
    },
  ],
  disambiguation:
    "リリーフニップル（逃し弁付き）と混同しない。ねじサイズは写真から判別不可能。B型(45°)を横から撮ると直線に見えることがあるので、注入口がねじ軸と明確に一直線の時のみA型とし、判断に迷う場合は属性キーワードを付けず汎用キーワードのみを出力すること。",
  exactModelCues: ["NGA-", "NGB-", "NGC-", "NPY-", "NBH-"],
};
