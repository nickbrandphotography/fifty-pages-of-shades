"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { formatAUD } from "@/lib/catalog";
import type { PaperOption } from "@/lib/paperPrints";

/** Paper print picker on an artwork page: the smaller, entry-level way to own the work. */
type Live = { buyable: boolean; sizes?: Record<string, { price: number; remaining: number | null; available: boolean }> };

export default function PaperPrints({ slug, title, options: base, paper, framingNote, shippingAU, artistProofs }: {
  slug: string; title: string; options: PaperOption[]; paper: string; framingNote: string; shippingAU: number; artistProofs: number;
}) {
  // Shopify's live price and prints-left, when the work is for sale there. Until then: "Enquire".
  const [live, setLive] = useState<Live>({ buyable: false });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    fetch(`/api/paper/${slug}/`).then((r) => r.json()).then(setLive).catch(() => {});
  }, [slug]);
  const options = base.map((o) => {
    const l = live.buyable ? live.sizes?.[o.sheet] : undefined;
    if (!l) return o;
    const remaining = l.remaining ?? (l.available ? o.remaining : 0);
    return { ...o, price: l.price, remaining: l.available ? remaining : 0, sold: o.edition - remaining };
  });
  const buyable = live.buyable && Boolean(live.sizes);
  const open = options.filter((o) => o.remaining > 0);
  const [key, setKey] = useState(open[0]?.key ?? options[0].key);
  const o = options.find((x) => x.key === key) ?? options[0];
  const soldOut = o.remaining <= 0;
  const enquireHref =
    `/contact/?work=${encodeURIComponent(title)}&size=${encodeURIComponent(`${o.name} paper print (${o.sheetLabel})`)}` +
    `&frame=${encodeURIComponent("Paper print, unframed")}&price=${soldOut ? "" : o.price}`;

  async function buy() {
    setBusy(true); setProblem("");
    try {
      const res = await fetch("/api/checkout/", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, sheet: o.sheet }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) { window.location.href = data.url; return; }
      setProblem(data.error === "sold-out" ? "That size has just sold out." : "Checkout couldn't open. Please try again, or ask us below.");
    } catch {
      setProblem("Checkout couldn't open. Please try again, or ask us below.");
    }
    setBusy(false);
  }

  return (
    <section id="paper-prints" className="mt-20 scroll-mt-24 border-t border-line pt-12" aria-labelledby="paper-prints-h">
      <div className="grid gap-10 lg:grid-cols-[1fr_1fr]">
        <div>
          <div className="eyebrow mb-3">Paper prints</div>
          <h2 id="paper-prints-h" className="font-serif text-3xl">{title} as a signed paper print</h2>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-ink/65">
            A smaller way to own this work. Each print is made on {paper.toLowerCase()}, signed and numbered by Nick Brand,
            and comes with a certificate. The photograph is never cropped: it sits at its true shape on the sheet, with a white
            border, ready for a standard frame and mat.
          </p>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink/65">
            Every size is its own small edition, numbered separately from the canvas edition, and is never reprinted once it
            closes. Plus {artistProofs} artist&apos;s proofs per size.{" "}
            <Link href="/prints/" className="underline underline-offset-4">How paper prints work</Link>
          </p>
        </div>

        <div>
          <div className="mb-2 text-sm text-ink/60">Size</div>
          <div className="flex flex-wrap gap-2">
            {options.map((x) => (
              <button key={x.key} onClick={() => setKey(x.key)} disabled={x.remaining <= 0}
                className={`border px-3 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-40 ${key === x.key ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"}`}>
                {x.name} · {x.sheet}
              </button>
            ))}
          </div>

          <div className="mt-6 border-t border-line pt-6">
            <div className="font-serif text-3xl">{soldOut ? "Edition closed" : formatAUD(o.price)}</div>
            <div className="mt-1 text-xs text-ink/45">
              {o.sheetLabel}, {o.imageLabel}. {framingNote}
            </div>
            <div className="mt-1 text-xs text-stone">
              Edition of {o.edition}{o.sold > 0 ? ` · ${o.remaining} remaining` : ""} · Delivery {formatAUD(shippingAU)} within Australia
            </div>
            {!soldOut && buyable && (
              <>
                <button onClick={buy} disabled={busy}
                  className="mt-6 w-full border border-ink bg-ink px-6 py-4 text-center text-xs uppercase tracking-widest2 text-paper transition hover:bg-transparent hover:text-ink disabled:opacity-60">
                  {busy ? "Opening secure checkout…" : `Buy now · ${formatAUD(o.price)}`}
                </button>
                <p className="mt-2 text-center text-xs text-ink/45">
                  Secure checkout by Shopify: card, Apple Pay, Google Pay or PayPal.{" "}
                  <a href={enquireHref} className="underline underline-offset-2">Ask a question first</a>
                </p>
                {problem && <p className="mt-2 text-center text-xs text-red-700">{problem}</p>}
              </>
            )}
            {!soldOut && !buyable && (
              <a href={enquireHref}
                className="mt-6 inline-block w-full border border-ink px-6 py-4 text-center text-xs uppercase tracking-widest2 text-ink transition hover:bg-ink hover:text-paper">
                Enquire about a paper print
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
