import { NextResponse } from "next/server";
import { importLinkStats, listLinkStats } from "@/lib/tracking";

// Behind the Basic Auth gate in middleware.ts.
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ ok: true, opens: await listLinkStats().catch(() => []) });
}

// One-time copy of opens recorded on ritushka.com before 7 Dec 2026.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!Array.isArray(body)) return NextResponse.json({ ok: false, error: "bad-request" }, { status: 400 });
  return NextResponse.json({ ok: true, imported: await importLinkStats(body) });
}
