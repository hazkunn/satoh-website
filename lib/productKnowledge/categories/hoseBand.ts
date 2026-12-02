import type { ProductCategoryKnowledge } from "../types";

export const hoseBand: ProductCategoryKnowledge = {
  id: "hose-band",
  catalogName: "ホースバンド",
  catalogNameEn: "hose band / clamp band",
  maker: "汎用品（一般）",
  definition: "ワームドライブ（ねじ回し）式でホースを配管・継手に締め付けるバンド金具。",
  aliases: [
    "ホースバンド", "クランプバンド", "ホースクランプ", "バンド", "締め付けバンド",
    "hose clamp", "clamp band", "ジュビリークリップ",
  ],
  visualSignature: "金属の帯バンドにねじ（ワームドライブ）が付いた締付金具。マイナスドライバで回す溝がある。",
  genericKeyword: "ホースバンド",
  attributes: [],
  disambiguation:
    "管継手ではなく締付バンド。サイズ記号・適合ホース外径は判別困難。",
  exactModelCues: [],
};
