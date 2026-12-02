import type { ProductCategoryKnowledge } from "../types";

export const socket: ProductCategoryKnowledge = {
  id: "ss-steel-socket",
  catalogName: "SS鉄ソケット",
  catalogNameEn: "SS-steel threaded socket",
  maker: "汎用品（一般）",
  definition: "両端を管用テーパねじ（PT/Rc）で接続し、同呼び径のSS鋼管を直管状に結合するねじ込み式鋼管継手。JIS B 2316準拠。",
  aliases: [
    "ソケット", "ねじ込みソケット", "管継手ソケット", "ストレートソケット",
    "pipe socket", "threaded socket", "coupling",
  ],
  visualSignature: "金属製の円筒形、両端にねじが切ってある直管継手（カップリング）。中央に六角の締付部があることが多い。",
  genericKeyword: "ソケット",
  attributes: [],
  disambiguation:
    "溶接キャップ（末端封止）とは異なり管を繋ぐ継手。呼び径（6A〜150A）は判別困難。",
  exactModelCues: ["SSS"],
};
