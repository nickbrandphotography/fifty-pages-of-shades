import { NextResponse } from "next/server";
import { paperStock, shopifyConfigured } from "@/lib/shopify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Live price and prints-left for a work's paper prints, from Shopify.
// { buyable: false } when Shopify isn't set up or the work isn't in it yet: the page then offers "Enquire".
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!shopifyConfigured || !/^[a-z0-9-]+$/.test(slug)) return NextResponse.json({ buyable: false });
  try {
    const stock = await paperStock(slug);
    if (!stock) return NextResponse.json({ buyable: false });
    const sizes = Object.fromEntries(Object.entries(stock).map(([k, v]) => [k, { price: v.price, remaining: v.remaining, available: v.available }]));
    return NextResponse.json({ buyable: true, sizes }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch (err) {
    console.error("[paper] stock lookup failed", err);
    return NextResponse.json({ buyable: false });
  }
}
