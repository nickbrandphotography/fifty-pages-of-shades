import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import SignupForm from "@/components/SignupForm";
import { featured, altFor } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "The Book: Fifty Pages of Shades by Nick Brand",
  description: "Fifty Pages of Shades is becoming a book: black-and-white photographs of one woman, made with one light, by Sydney photographer Nick Brand. Join the waitlist for first access to the preorder.",
};

const editions = [
  ["The book", "The full series, printed and bound."],
  ["Signed and numbered", "A limited run, signed and numbered by Nick Brand."],
  ["Book and print", "The signed book with a small unframed print from the series."],
  ["Book and framed work", "The signed book with a framed work, at a preorder-only price."],
];

export default function BookPage() {
  const covers = featured().slice(0, 3);
  return (
    <div className="mx-auto max-w-content px-5 py-16 md:px-10">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Book" }]} />
      <div className="grid items-start gap-14 md:grid-cols-[1.1fr_1fr]">
        <div>
          <div className="eyebrow mb-3">In the making</div>
          <h1 className="font-serif text-5xl leading-tight">Fifty Pages of Shades, the book</h1>
          <p className="mt-6 font-serif text-2xl leading-relaxed text-ink/85">
            Fifty photographs of one woman, made with one light. The photographer won&rsquo;t tell you what you&rsquo;re looking at.
          </p>
          <div className="mt-6 space-y-4 text-ink/65">
            <p>
              Every work in this series is a close study of the human form, lit by a single light until skin becomes
              ridge, dune, horizon and canyon. None of the works is labelled. Most people who see them argue about what
              they show, and that is the point.
            </p>
            <p>
              The book gathers the whole series, page by page, as it was always meant to be seen. The size of the first
              edition depends on how many people join the waitlist. People on the waitlist hear first, before the preorder is announced anywhere else.
            </p>
          </div>
          <div className="mt-8">
            <SignupForm list="book" button="Join the waitlist" done="You're on the book waitlist. You'll hear before anyone else." />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {covers.map((a, i) => (
            <Link key={a.slug} href={`/artworks/${a.slug}/`} className={i === 0 ? "col-span-2" : ""}>
              <Image src={a.image} alt={altFor(a)} width={a.pixels.w} height={a.pixels.h}
                sizes="(max-width: 768px) 100vw, 40vw" className="h-auto w-full" />
            </Link>
          ))}
        </div>
      </div>

      <section className="mt-20 border-t border-line pt-10" aria-labelledby="editions">
        <h2 id="editions" className="font-serif text-3xl">Planned editions</h2>
        <p className="mt-3 max-w-2xl text-ink/60">Prices and quantities are announced to the waitlist first.</p>
        <dl className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {editions.map(([t, d]) => (
            <div key={t} className="border border-line p-5">
              <dt className="font-serif text-xl">{t}</dt>
              <dd className="mt-2 text-sm text-ink/60">{d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-16 border-t border-line pt-10" aria-labelledby="see">
        <h2 id="see" className="font-serif text-3xl">See the work before the book</h2>
        <p className="mt-3 max-w-2xl text-ink/60">
          The series is showing now at NITA Gallery in Surry Hills, Sydney. <Link href="/artworks/" className="underline">Browse the works</Link> or{" "}
          <Link href="/about/exhibitions/" className="underline">plan a visit</Link>.
        </p>
      </section>
    </div>
  );
}
