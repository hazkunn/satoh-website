import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { STOCK_KEY } from "@/lib/r2Json";
import { transact, txMessage } from "@/lib/r2Tx";
import { operator, unauthorized } from "@/lib/portal/operator";

export type MovementType = "add" | "sold";

export type MovementRequest = {
  slug: string;
  model: string;
  type: MovementType;
  quantity: number;
  operatorName: string;
};

export type MovementLog = {
  timestamp: string;
  slug: string;
  model: string;
  type: MovementType;
  quantity: number;
  operator: string;
  beforeStock: number;
  afterStock: number;
};

const movementLogs: MovementLog[] = [];

export async function POST(request: NextRequest) {
  const op = await operator();
  if (!op) return unauthorized();
  try {
    const body = (await request.json()) as MovementRequest;
    const { slug, model, type, quantity } = body;

    if (!slug || !type || !quantity) {
      return NextResponse.json(
        { error: "slug, type, quantity は必須です" },
        { status: 400 }
      );
    }

    if (type !== "add" && type !== "sold") {
      return NextResponse.json(
        { error: "type は 'add' または 'sold' である必要があります" },
        { status: 400 }
      );
    }

    if (quantity <= 0 || !Number.isInteger(quantity)) {
      return NextResponse.json(
        { error: "quantity は正の整数である必要があります" },
        { status: 400 }
      );
    }

    // locked read-modify-write (lib/r2Tx.ts). A read error now fails the request instead of
    // falling back to an empty list, which would have overwritten the whole stock file.
    const { beforeStock, afterStock } = await transact("money", async (tx) => {
      const data = await tx.stock();
      const item = data.items.find(
        (i) => i.slug === slug && i.model === (model ?? "")
      );
      const beforeStock = item?.stock ?? 0;
      const afterStock = type === "add" ? beforeStock + quantity : Math.max(0, beforeStock - quantity);
      if (item) {
        item.stock = afterStock;
      } else {
        data.items.push({ slug, model: model ?? "", stock: afterStock });
      }
      data.updatedAt = new Date().toISOString();
      tx.write(STOCK_KEY, data);
      return { beforeStock, afterStock };
    });

    const log: MovementLog = {
      timestamp: new Date().toISOString(),
      slug,
      model: model ?? "",
      type,
      quantity,
      operator: op.name,
      beforeStock,
      afterStock,
    };
    movementLogs.push(log);
    if (movementLogs.length > 500) {
      movementLogs.splice(0, movementLogs.length - 500);
    }

    revalidateTag("inventory", "max");

    return NextResponse.json({
      success: true,
      slug,
      model: model ?? "",
      beforeStock,
      afterStock,
      movement: log,
    });
  } catch (error) {
    const busy = txMessage(error);
    if (busy) return NextResponse.json({ error: busy }, { status: 503 });
    console.error("Movement API error:", error);
    return NextResponse.json(
      { error: "在庫更新に失敗しました" },
      { status: 500 }
    );
  }
}

export async function GET() {
  if (!(await operator())) return unauthorized();
  return NextResponse.json({ logs: movementLogs.slice(-50).reverse() });
  }
