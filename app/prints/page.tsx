import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import Breadcrumbs from "@/components/Breadcrumbs";
import Faq from "@/components/Faq";
import JsonLd from "@/components/JsonLd";
import NitaNote from "@/components/NitaNote";
import { artworks, altFor, formatAUD } from "@/lib/catalog";
import { PAPER, PAPER_SIZES, PAPER_FROM, paperFrom } from "@/lib/paperPrints";
import { site } from "@/lib/site";
import { applyLive } from "@/lib/live";

export const metadata: Metadata = {
  title: { absolute: "Signed Paper Prints | Fifty Pages of Shades" },
  description: `Signed, numbered paper prints of every Fifty Pages of Shades photograph, in A4, A3 and A2 small editions. From ${formatAUD(PAPER_FROM)}, by Sydney photographer Nick Brand.`,
};

const faqs = [
  { q: "How are paper prints different from the canvas works?", a: `They are smaller, printed on ${PAPER.paper.toLowerCase()} rather than canvas, and sold unframed. Each size is its own numbered edition, separate from the canvas edition, so owning a paper print never uses up a canvas.` },
  { q: "Are the paper prints limited?", a: `Yes. Each work has ${PAPER_SIZES.map((s) => `${s.edition} ${s.sheet}`).join(", ")} prints, plus ${PAPER.artistProofs} artist's proofs per size. An edition is fixed before the first sale and never raised or reprinted.` },
  { q: "Why does the price go up?", a: "Each size starts at a launch price. Once half of that size's edition has sold, the price for the remaining prints steps up, so the earliest buyers pay the least." },
  { q: "Will the photograph be cropped to fit the paper?", a: "Never. A4, A3 and A2 are a different shape from the photographs, so each one is printed at its true shape with a white border. That border suits a standard frame with a mat." },
  { q: "How do I frame a paper print?", a: "Each sheet is a standard A size, so it fits off-the-shelf A4, A3 or A2 frames, or a larger frame with a mat. We can also frame it for you; ask when you enquire." },
  { q: "How do I buy one?", a: "Open any work, choose a size under Paper prints and press Buy now. Checkout is secure and run by Shopify, with card, Apple Pay, Google Pay or PayPal. Each print is then made, signed and numbered for you and sent with tracking. Questions first? Use the enquiry link beside the button." },
  { q: "How are they delivered?", a: `${formatAUD(PAPER.shippingAU)} anywhere in Australia, tracked. A4 and A3 travel flat in a rigid mailer, A2 rolled in a tube. International delivery is quoted before you pay.` },
];

export default async function PrintsPage() {
  await applyLive();
  const offers = {
    "@context": "https://schema.org", "@type": "OfferCatalog", name: "Fifty Pages of Shades paper prints",
    url: `${site.url}/prints/`,
    itemListElement: artworks.filter((a) => paperFrom(a) !== null).map((a) => ({
      "@type": "Offer", priceCurrency: "AUD", price: paperFrom(a), availability: "https://schema.org/LimitedAvailability",
      url: `${site.url}/artworks/${a.slug}/#paper-prints`,
      itemOffered: { "@type": "VisualArtwork", name: `${a.title} (paper print)`, artform: "Photography", artMedium: "Pigment print on paper", creator: { "@id": `${site.url}/#nick-brand` }, image: `${site.url}${a.thumb}` },
    })),
  };

  return (
    <div className="mx-auto max-w-content px-5 py-16 md:px-10">
      <JsonLd data={offers} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Paper Prints" }]} />

      <div className="max-w-3xl">
        <div className="eyebrow mb-3">Paper prints</div>
        <h1 className="font-serif text-5xl leading-tight">Signed paper prints, from {formatAUD(PAPER_FROM)}</h1>
        <p className="mt-6 font-serif text-2xl leading-relaxed text-ink/85">
          Every photograph in Fifty Pages of Shades, in three smaller sizes on fine-art paper. Signed and numbered by
          Nick Brand, in small editions that close for good.
        </p>
      </div>

      <section className="mt-16 border-t border-line pt-10" aria-labelledby="sizes">
        <h2 id="sizes" className="font-serif text-3xl">Sizes, editions and prices</h2>
        <p className="mt-3 max-w-2xl text-ink/60">
          The same three sizes for every work. Each size is a separate edition for that work, numbered apart from the canvas
          edition. Prices are for the unframed print and rise once half of an edition has sold.
        </p>
        <div className="mt-8 overflow-x-auto">
          <table className="w-full max-w-3xl text-left text-sm">
            <thead>
              <tr className="border-b border-line text-ink/50">
                <th className="py-3 pr-4 font-normal">Size</th>
                <th className="py-3 pr-4 font-normal">Sheet</th>
                <th className="py-3 pr-4 font-normal">Edition per work</th>
                <th className="py-3 font-normal">Launch price</th>
              </tr>
            </thead>
            <tbody>
              {PAPER_SIZES.map((s) => (
                <tr key={s.key} className="border-b border-line">
                  <td className="py-4 pr-4 text-ink/85">{s.name}</td>
                  <td className="py-4 pr-4 text-ink/60">{s.sheet}, {s.sheetCm[0]} x {s.sheetCm[1]} cm</td>
                  <td className="py-4 pr-4 text-ink/60">{s.edition} + {PAPER.artistProofs} AP</td>
                  <td className="py-4 font-serif text-lg">{formatAUD(s.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="mt-6 max-w-2xl list-disc space-y-1 pl-5 text-sm text-ink/60">
          <li>{PAPER.paper}, {PAPER.inks.toLowerCase()}, made to last.</li>
          <li>Signed and numbered by hand, with a signed certificate of authenticity.</li>
          <li>Never cropped: each photograph is printed at its true shape with a white border, ready for a standard frame and mat.</li>
          <li>Delivery {formatAUD(PAPER.shippingAU)} within Australia. <Link href="/shipping/#paper" className="underline">Shipping</Link></li>
        </ul>
      </section>

      <section className="mt-16 border-t border-line pt-10" aria-labelledby="choose">
        <h2 id="choose" className="font-serif text-3xl">Choose a work</h2>
        <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
          {artworks.map((a) => {
            const from = paperFrom(a);
            return (
              <Link key={a.slug} href={`/artworks/${a.slug}/#paper-prints`} className="group block">
                <div className="flex aspect-square items-center justify-center bg-paper p-4">
                  <Image src={a.thumb} alt={altFor(a)} width={a.pixels.w} height={a.pixels.h}
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    className="h-auto max-h-full w-auto max-w-full shadow-[0_18px_40px_-24px_rgba(0,0,0,0.55)] transition duration-700 group-hover:scale-[1.02]" />
                </div>
                <div className="mt-3 font-serif text-base leading-snug">{a.title}</div>
                <div className="mt-1 text-xs text-ink/55">{from !== null ? `From ${formatAUD(from)}` : "Paper editions closed"}</div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mt-16 max-w-3xl border-t border-line pt-10" aria-labelledby="faq">
        <h2 id="faq" className="mb-6 font-serif text-3xl">Questions</h2>
        <Faq items={faqs} />
      </section>

      <p className="mt-10 max-w-2xl text-sm text-ink/60">
        Looking for something larger? The <Link href="/artworks/" className="underline">canvas works</Link> start
        at 60 x 60 cm, framed and ready to hang.
      </p>

      <NitaNote audience="See the paper prints and canvases side by side at the gallery." />
    </div>
  );
}
