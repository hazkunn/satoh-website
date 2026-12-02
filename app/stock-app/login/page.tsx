import { redirect } from "next/navigation";

// The stock app now uses the portal login (proxy.ts sends logged-out users there).
export default function StockAppLoginPage() {
  redirect("/stock-app");
}
