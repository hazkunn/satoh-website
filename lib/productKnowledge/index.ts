// Barrel for product knowledge.
// Routes import from "@/lib/productKnowledge" (this file).
export type { ProductCategoryKnowledge, ProductAttribute, ProductAttributeOption } from "./types";
export {
  productCategories,
  getProductKnowledge,
  renderCategoryMenu,
  renderForVision,
  renderForText,
} from "./registry";
