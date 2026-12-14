import { NextResponse } from "next/server";
import { checkoutFor, paperStock, shopifyConfigured } from "@/lib/shopify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// "Buy now" for a paper print: looks the variant up on the server (never trusting an ID from
// the browser), makes a one-item Shopify cart and returns its checkout address.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const slug = String(body?.slug || "");
  const sheet = String(body?.sheet || "").toUpperCase();
  if (!shopifyConfigured) return NextResponse.json({ ok: false, error: "not-configured" }, { status: 503 });
  if (!/^[a-z0-9-]+$/.test(slug) || !/^A[0-9]$/.test(sheet)) return NextResponse.json({ ok: false, error: "bad-request" }, { status: 400 });
  try {
    const stock = await paperStock(slug);
    if (!stock) return NextResponse.json({ ok: false, error: "not-found" }, { status: 404 });
    const v = stock[sheet];
    if (!v || !v.available) return NextResponse.json({ ok: false, error: "sold-out" }, { status: 409 });
    return NextResponse.json({ ok: true, url: await checkoutFor(v.variantId) });
  } catch (err) {
    console.error("[checkout] failed", err);
    return NextResponse.json({ ok: false, error: "checkout-failed" }, { status: 502 });
  }
}
