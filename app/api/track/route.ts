import { NextResponse } from "next/server";
import { isKnownCode, notifyFirstOpen, recordOpen } from "@/lib/tracking";

export const dynamic = "force-dynamic";

// Sent with navigator.sendBeacon as text/plain from /p/<code>/.
export async function POST(req: Request) {
  let code = "";
  try {
    code = String(JSON.parse(await req.text()).code || "").toLowerCase();
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  if (isKnownCode(code)) {
    try {
      const first = await recordOpen(code, req.headers.get("user-agent") || "");
      if (first) await notifyFirstOpen(code);
    } catch (err) {
      console.error("[api/track]", err);
    }
  }
  return new NextResponse(null, { status: 204 });
}
