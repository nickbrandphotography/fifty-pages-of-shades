import type { Metadata } from "next";
import { PAPER } from "@/lib/paperPrints";
import { formatAUD } from "@/lib/catalog";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Shipping and Delivery",
  description: "Shipping for Fifty Pages of Shades: paper prints and rolled canvas from $19 within Australia; framed works and international orders quoted before you pay.",
};

// Rates agreed with Nick, 13 Dec 2026, from the Australia Post and Sendle research.
// Tubes up to 105 cm go by Australia Post; longer tubes go by courier (Sendle pickup).
const rolled: [string, string, string][] = [
  ["Short side up to 80 cm", "For example 60 × 60 cm or 90 × 60 cm", "$19"],
  ["Short side 81 to 150 cm", "For example 100 × 100 cm or 150 × 100 cm", "$55"],
  ["Short side over 150 cm", "For example 200 × 200 cm or 300 × 200 cm", "Quoted"],
];

export default function ShippingPage() {
  const n = site.nita;
  return (
    <div className="mx-auto max-w-content px-5 py-16 md:px-10">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Shipping" }]} />
      <div className="max-w-3xl">
        <div className="eyebrow mb-3">Delivery</div>
        <h1 className="font-serif text-5xl leading-tight">Shipping</h1>
        <p className="mt-6 font-serif text-2xl leading-relaxed text-ink/85">
          Every work is packed by hand in Sydney and sent with tracking. You always know the delivery cost before you pay.
        </p>
      </div>

      <section className="mt-16 border-t border-line pt-10" aria-labelledby="rolled">
        <h2 id="rolled" className="font-serif text-3xl">Rolled canvas, within Australia</h2>
        <p className="mt-3 max-w-2xl text-ink/60">
          An unframed canvas is rolled around a rigid tube, with a border of extra canvas so it can be stretched or
          framed where you live. The rate depends on the shorter side of the work, because that sets the length of the tube.
        </p>
        <div className="mt-8 overflow-x-auto">
          <table className="w-full max-w-3xl text-left text-sm">
            <thead>
              <tr className="border-b border-line text-ink/50">
                <th className="py-3 pr-4 font-normal">Size of work</th>
                <th className="py-3 pr-4 font-normal">Examples</th>
                <th className="py-3 font-normal">Delivery</th>
              </tr>
            </thead>
            <tbody>
              {rolled.map(([size, eg, price]) => (
                <tr key={size} className="border-b border-line">
                  <td className="py-4 pr-4 text-ink/85">{size}</td>
                  <td className="py-4 pr-4 text-ink/60">{eg}</td>
                  <td className="py-4 font-serif text-lg">{price}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 max-w-2xl text-sm text-ink/50">
          Prices are in Australian dollars. Works up to 80 cm on the short side travel by Australia
          Post. Larger tubes go by courier. Works over 150 cm on the short side are too long for a standard courier, so
          we arrange the best freight option and quote it to you first.
        </p>
      </section>

      <section id="paper" className="mt-16 scroll-mt-24 border-t border-line pt-10" aria-labelledby="paper-h">
        <h2 id="paper-h" className="font-serif text-3xl">Paper prints, within Australia</h2>
        <p className="mt-3 max-w-2xl text-ink/60">
          A flat <span className="font-serif text-lg text-ink">{formatAUD(PAPER.shippingAU)}</span> for any paper print, tracked
          with Australia Post. A4 and A3 prints travel flat in a rigid mailer; A2 prints are rolled in a tube.
          See <Link href="/prints/" className="underline">paper prints</Link>.
        </p>
      </section>

      <section className="mt-16 border-t border-line pt-10" aria-labelledby="framed">
        <h2 id="framed" className="font-serif text-3xl">Framed works</h2>
        <div className="mt-3 max-w-2xl space-y-4 text-ink/60">
          <p>
            Framed works arrive wired and ready to hang. Because a framed work travels as a crated or boxed piece, its
            delivery is quoted for each order, based on the size and where it is going. We confirm the cost with you
            before you pay.
          </p>
          <p>
            In Sydney you are welcome to collect from {n.name}, {n.street}, {n.suburb}, by arrangement.
          </p>
        </div>
      </section>

      <section className="mt-16 border-t border-line pt-10" aria-labelledby="intl">
        <h2 id="intl" className="font-serif text-3xl">International orders</h2>
        <div className="mt-3 max-w-2xl space-y-4 text-ink/60">
          <p>
            We ship worldwide. Every international order, rolled or framed, is quoted before you pay, so the price
            reflects the real cost of getting the work to your door safely.
          </p>
          <p>
            Import duties and local taxes are set by your country and are paid by the buyer on arrival.
          </p>
        </div>
      </section>

      <section className="mt-16 border-t border-line pt-10" aria-labelledby="damage">
        <h2 id="damage" className="font-serif text-3xl">If something arrives damaged</h2>
        <div className="mt-3 max-w-2xl space-y-4 text-ink/60">
          <p>
            Please keep the packaging and email photos of the package and the work to{" "}
            <a href={`mailto:${site.email}`} className="underline">{site.email}</a>. We will sort it out with you directly.
          </p>
          <p className="text-sm text-ink/50">Nothing on this page limits your rights under the Australian Consumer Law.</p>
        </div>
      </section>

      <section className="mt-16 border-t border-line pt-10" aria-labelledby="ask">
        <h2 id="ask" className="font-serif text-3xl">Questions</h2>
        <p className="mt-3 max-w-2xl text-ink/60">
          Call <a href={`tel:${n.phoneIntl}`} className="underline">{n.phone}</a>, email{" "}
          <a href={`mailto:${site.email}`} className="underline">{site.email}</a>, or{" "}
          <Link href="/contact/" className="underline">send an enquiry</Link> with your size and postcode for a quote.
        </p>
      </section>
    </div>
  );
}
