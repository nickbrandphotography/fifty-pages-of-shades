import { NextResponse } from "next/server";
import { addSubscriber, validEmail, LISTS, type ListName } from "@/lib/subscribers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ ok: false, error: "bad-request" }, { status: 400 });
  // Spam trap: hidden field people never see. Pretend success.
  if (String(body.website || "").trim()) return NextResponse.json({ ok: true });

  const email = String(body.email || "").trim();
  if (!validEmail(email)) return NextResponse.json({ ok: false, error: "bad-email" }, { status: 422 });
  const list: ListName = LISTS.includes(body.list) ? body.list : "guess";

  try {
    const saved = await addSubscriber(email, list, String(body.page || ""));
    if (!saved) return NextResponse.json({ ok: false, error: "no-store" }, { status: 503 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[subscribe] STORE FAILED", err);
    return NextResponse.json({ ok: false, error: "store-failed" }, { status: 503 });
  }
}
