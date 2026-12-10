import type { Metadata } from "next";
import { listArtworks, registerStoreEnabled } from "@/lib/register-store";
import { listEnquiries } from "@/lib/enquiries";
import { listSubscribers } from "@/lib/subscribers";
import ArtworkRegister from "@/components/ArtworkRegister";
import EnquiryList from "@/components/EnquiryList";
import { listLinkStats } from "@/lib/tracking";
import published from "@/data/register-published.json";
import type { PublishedState } from "@/lib/publish-state";

// Password-protected by middleware.ts.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Studio Admin", robots: { index: false, follow: false } };

export default async function AdminPage() {
  let error = "";
  const fail = (err: any) => { error = `The database can't be reached (${String(err?.cause?.code || err?.message || err)}).`; return []; };
  const [records, enquiries] = registerStoreEnabled
    ? await Promise.all([listArtworks().catch(fail), listEnquiries().catch(fail)])
    : [[], []];
  const subscribers = registerStoreEnabled ? await listSubscribers().catch(() => []) : [];
  const opens = registerStoreEnabled ? await listLinkStats().catch(() => []) : [];
  const fmt = (t: number) => t ? new Date(t).toLocaleString("en-AU", { timeZone: "Australia/Sydney", dateStyle: "medium", timeStyle: "short" }) : "—";
  if (!registerStoreEnabled) error = "Storage isn’t connected yet, so nothing can be saved. Connect the Upstash database to this project in Vercel → Storage, then redeploy.";
  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
      <header className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line pb-5">
        <h1 className="font-serif text-3xl text-ink">Studio Admin</h1>
        <nav className="flex gap-4 text-sm text-ink/60">
          <a href="#enquiries" className="underline">Enquiries ({enquiries.filter(e => e.status === "new").length} new)</a>
          <a href="#subscribers" className="underline">Email list ({subscribers.length})</a>
          <a href="#register" className="underline">Artwork Register ({records.length})</a>
          <a href="#opens" className="underline">PDF opens ({opens.length})</a>
        </nav>
      </header>
      <div id="enquiries"><EnquiryList initial={enquiries} /></div>
      <section id="subscribers" className="mt-14">
        <h2 className="font-serif text-2xl text-ink">Email list ({subscribers.length})</h2>
        <p className="mt-1 text-sm text-ink/60">guess = the monthly answer · book = book waitlist · prints = prints launch. Copy the box below into your email tool.</p>
        <textarea readOnly rows={3} className="mt-3 w-full border border-line p-2 text-xs"
          value={subscribers.map(s => s.email).join(", ")} />
        <table className="mt-3 w-full text-left text-sm">
          <thead className="text-ink/50"><tr><th className="py-1">Email</th><th>Lists</th><th>Signed up on</th><th>Joined</th></tr></thead>
          <tbody>
            {subscribers.map(s => (
              <tr key={s.email} className="border-t border-line"><td className="py-1">{s.email}</td><td>{s.lists}</td><td>{s.page}</td><td>{fmt(s.createdAt)}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
      <div id="register" className="mt-14">
        <h2 className="font-serif text-2xl text-ink">Artwork Register</h2>
        <ArtworkRegister initial={records} thumbs={{}} error={error} published={published as PublishedState} />
      </div>
      <section id="opens" className="mt-14">
        <h2 className="font-serif text-2xl text-ink">Outreach PDF opens</h2>
        <p className="mt-1 text-sm text-ink/60">
          Fifty Pages of Shades links only (Ritushka’s are on ritushka.com/admin). Opens are counted only
          from a real browser. “Link checks” include automatic scans by the recipient’s email security,
          so a check without an open usually means nobody has looked yet.
        </p>
        {opens.length === 0 ? (
          <p className="mt-4 text-sm text-ink/60">No tracked links opened yet.</p>
        ) : (
          <table className="mt-4 w-full text-left text-sm">
            <thead className="text-ink/60"><tr><th className="py-2 pr-4">Recipient</th><th className="pr-4">Opens</th><th className="pr-4">First opened</th><th className="pr-4">Last opened</th><th>Link checks</th></tr></thead>
            <tbody>
              {opens.map(o => (
                <tr key={o.code} className="border-t border-line">
                  <td className="py-2 pr-4">{o.label.replace(/\s*\(Fifty Pages\)\s*$/, "")}</td><td className="pr-4">{o.opens}</td>
                  <td className="pr-4">{fmt(o.firstOpen)}</td><td className="pr-4">{fmt(o.lastOpen)}</td><td>{o.hits}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
