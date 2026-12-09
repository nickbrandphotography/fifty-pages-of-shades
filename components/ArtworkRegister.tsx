'use client';
import { useEffect, useMemo, useState } from 'react';
import { upload as blobUpload } from '@vercel/blob/client';
import PublishButton, { type PublishStatus } from './PublishButton';
import { registerSections, registerFields, type RegisterField } from '@/lib/register-fields';
import { LABELS, displayLabel, type PublishLabel, type PublishedState } from '@/lib/publish-state';

type Rec = Record<string, string>;
const IMAGE_FIELD = 'Image URLs';
const OPEN_SECTIONS = new Set(['Identification', 'Artwork & Story', 'Production & Edition', 'Pricing & Sales']);
const input = 'w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none';

/** Decode a photo. createImageBitmap first; if the browser can't (Safari with
 *  some HEIC files, older Safari generally), fall back to an <img> element,
 *  which is how Safari reads iPhone/Mac HEIC photos. */
async function decode(file: File): Promise<{ src: CanvasImageSource; width: number; height: number }> {
  try {
    const bmp = await createImageBitmap(file);
    return { src: bmp, width: bmp.width, height: bmp.height };
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return { src: img, width: img.naturalWidth, height: img.naturalHeight };
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
  }
}

const EXT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic',
  heif: 'image/heif', tif: 'image/tiff', tiff: 'image/tiff', gif: 'image/gif', avif: 'image/avif',
};
/** Browsers often leave HEIC (and other) files untyped; go by the extension then. */
const typeOf = (f: File) => (f.type && f.type !== 'application/octet-stream' ? f.type
  : EXT_TYPES[(f.name.split('.').pop() || '').toLowerCase()] || 'application/octet-stream');

/** Rejects if `p` hasn't settled within `ms` (a stuck decode or upload must not hang the page). */
function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  return new Promise((ok, fail) => {
    const t = setTimeout(() => fail(new Error(`${what} timed out`)), ms);
    p.then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); fail(e); });
  });
}

/** After a save the site's pages are marked out of date and rebuild on their next visit,
 *  and that first visit can still get the previous version. Visiting the pages that list
 *  works by status once, straight away, means real visitors get the new one. */
function warmPages() {
  for (const p of ['/', '/artworks/', '/collections/fifty-pages-of-shades/']) {
    setTimeout(() => fetch(p, { cache: 'no-store', credentials: 'omit' }).catch(() => null), 1500);
  }
}

function Badge({ label }: { label?: PublishLabel }) {
  if (!label) return null;
  const l = LABELS[label];
  return <span title={l.hint} className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-normal ${l.tone}`}>{l.text}</span>;
}

/** Resize a photo in the browser to max 2400 px on the long side, as JPEG. */
async function resize(file: File): Promise<Blob> {
  const img = await decode(file);
  const scale = Math.min(1, 2400 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d')!.drawImage(img.src, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, fail) => canvas.toBlob(b => (b ? ok(b) : fail(new Error('resize failed'))), 'image/jpeg', 0.88));
}

export default function ArtworkRegister({ initial, thumbs, error, published = {} }: { initial: Rec[]; thumbs: Record<string, string>; error?: string; published?: PublishedState }) {
  const [rows, setRows] = useState<Rec[]>(initial);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [edit, setEdit] = useState<Rec | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(error || '');
  const [labels, setLabels] = useState<Record<string, PublishLabel>>({});
  const [pub, setPub] = useState<PublishStatus>({ running: false, live: null, head: null });
  useEffect(() => {
    let live = true;
    const shown = pub.live || published;
    Promise.all(rows.map(async r => [r['Artwork ID'], await displayLabel(r, shown, pub.head, pub.running)] as const))
      .then(pairs => { if (live) setLabels(Object.fromEntries(pairs)); })
      .catch(() => {});
    return () => { live = false; };
  }, [rows, published, pub]);

  const statuses = registerFields.find(f => f.key === 'Status')?.options || [];
  const filtered = useMemo(() => rows.filter(r =>
    (status === 'all' || r['Status'] === status) &&
    (!q || Object.values(r).join(' ').toLowerCase().includes(q.toLowerCase()))
  ), [rows, q, status]);

  const thumbOf = (r: Rec) => (r[IMAGE_FIELD] || '').split('\n').filter(Boolean)[0] || thumbs[r['Artwork ID']];
  const size = (r: Rec) => r['Standard Size WxH (cm)'] || '';

  function open(r: Rec | null) {
    if (dirty && !confirm('Discard your unsaved changes?')) return;
    setEdit(r ? { ...r } : { Status: 'Available', Currency: 'AUD', 'Edition Type': 'Limited Edition', 'Series / Collection': 'Fifty Pages of Shades', 'Copyright Holder': '© Nick Brand', Signed: 'Yes', 'Certificate of Authenticity': 'Yes' });
    setDirty(false); setMsg('');
    window.scrollTo({ top: 0 });
  }
  const change = (k: string, v: string) => { setEdit(e => ({ ...(e || {}), [k]: v })); setDirty(true); };

  async function save() {
    if (!edit) return;
    if (!edit['Title']?.trim()) { setMsg('Please give the artwork a title.'); return; }
    setBusy('Saving…');
    const res = await fetch('/api/admin/artworks/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(edit) });
    const json = await res.json().catch(() => ({}));
    setBusy('');
    if (!json.ok) { setMsg(`Not saved: ${json.error || res.status}`); return; }
    const saved: Rec = json.artwork;
    warmPages();
    setRows(rs => {
      const i = rs.findIndex(r => r['Artwork ID'] === saved['Artwork ID']);
      const next = i >= 0 ? rs.map((r, j) => (j === i ? saved : r)) : [...rs, saved];
      return next.sort((a, b) => (a['Artwork ID'] || '').localeCompare(b['Artwork ID'] || '', undefined, { numeric: true }));
    });
    setEdit(saved); setDirty(false);
    setMsg(`Saved ${saved['Artwork ID']} — ${saved['Title']}.`);
  }

  async function remove() {
    const id = edit?.['Artwork ID'];
    if (!id || !confirm(`Delete ${id} — ${edit?.['Title']} from the register? This can't be undone. (Consider setting Status to Archived instead.)`)) return;
    await fetch(`/api/admin/artworks/?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    setRows(rs => rs.filter(r => r['Artwork ID'] !== id));
    setEdit(null); setDirty(false); setMsg(`Deleted ${id}.`);
  }

  async function upload(files: FileList | null) {
    if (!files?.length || !edit) return;
    const id = (edit['Artwork ID'] || 'new').replace(/[^A-Za-z0-9-]/g, '') || 'new';
    const list = Array.from(files);
    const urls: string[] = [];
    let originals = 0;
    for (const [n, f] of list.entries()) {
      const label = `photo ${n + 1} of ${list.length} (${f.name})`;
      setMsg('');
      setBusy(`Preparing ${label}…`);
      let url = '';
      // 1. Usual route: shrink in the browser to 2400 px, then upload (fast, small).
      try {
        const jpeg = await withTimeout(resize(f), 30000, 'reading the photo');
        setBusy(`Uploading ${label}…`);
        const fd = new FormData();
        fd.append('file', new File([jpeg], f.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }));
        fd.append('id', id);
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 90000);
        const res = await fetch('/api/admin/artworks/upload/', { method: 'POST', body: fd, credentials: 'same-origin', signal: ctl.signal })
          .finally(() => clearTimeout(t));
        if (res.status === 401) {
          setBusy('');
          setMsg('Your login has expired — reload the page, sign in again, then add the photo again.');
          return;
        }
        const json = await res.json().catch(() => ({}));
        if (json.ok) url = json.url;
        else if (json.error === 'blob-not-configured') {
          setBusy('');
          setMsg('Photo storage isn’t set up yet: connect a Blob store to this project in Vercel → Storage, then redeploy.');
          return;
        } else console.error('[upload] resized upload failed', res.status, json);
      } catch (err) {
        console.error('[upload] could not shrink or upload', f.name, f.type, f.size, err);
      }
      // 2. Fallback: send the original straight to photo storage. The publish
      //    step resizes it (and converts HEIC) when it goes on the website.
      if (!url) {
        try {
          setBusy(`Uploading ${label} — sending the original, this can take a minute…`);
          const ctl = new AbortController();
          const t = setTimeout(() => ctl.abort(), 300000);
          const name = f.name.replace(/[^A-Za-z0-9.-]+/g, '-').toLowerCase().slice(-80) || 'photo.jpg';
          const blob = await blobUpload(`artworks/${id}/${name}`, f, {
            access: 'public',
            handleUploadUrl: '/api/admin/artworks/upload-token/',
            contentType: typeOf(f),
            multipart: f.size > 8 * 1024 * 1024,
            abortSignal: ctl.signal,
            onUploadProgress: p => setBusy(`Uploading ${label}… ${Math.round(p.percentage)}%`),
          }).finally(() => clearTimeout(t));
          url = blob.url;
          originals++;
        } catch (err) {
          console.error('[upload] original upload failed', f.name, err);
          setBusy('');
          setMsg(`“${f.name}” didn’t upload (${(err as Error)?.message || 'unknown error'}). Check the internet connection and try again; if it keeps failing, export the photo as a JPEG first.`);
          if (urls.length) break;
          return;
        }
      }
      urls.push(url);
    }
    setBusy('');
    if (!urls.length) return;
    // A new photo goes first: the first uploaded photo is the one the website uses.
    const all = [...urls, ...(edit[IMAGE_FIELD] || '').split('\n').filter(Boolean)];
    setEdit(e => ({ ...(e || {}), [IMAGE_FIELD]: all.join('\n') }));
    setDirty(true);
    setMsg(`${urls.length} photo${urls.length > 1 ? 's' : ''} added — click Save to keep ${urls.length > 1 ? 'them' : 'it'}, then Publish to website.`
      + (originals ? ' (Sent as the original file; if the preview doesn’t show in this browser, it will still go on the website when you publish.)' : ''));
  }

  async function seed() {
    setBusy('Adding the website’s artworks…');
    const res = await fetch('/api/admin/artworks/seed/', { method: 'POST' });
    const json = await res.json().catch(() => ({}));
    setBusy('');
    if (!json.ok) { setMsg(`Couldn’t add them: ${json.error || res.status}`); return; }
    const list = await fetch('/api/admin/artworks/').then(r => r.json()).catch(() => ({}));
    if (list.ok) setRows(list.artworks);
    setMsg(`Added ${json.saved} artworks from the website${json.skipped ? ` (${json.skipped} were already here)` : ''}.`);
  }

  function field(f: RegisterField) {
    const v = edit?.[f.key] ?? '';
    const id = `f-${f.key.replace(/\W+/g, '-')}`;
    let control;
    if (f.computed) control = <div className="rounded-md bg-line/50 px-3 py-2 text-sm text-ink/80">{v || '—'}</div>;
    else if (f.type === 'select') control = (
      <select id={id} className={input} value={v} onChange={e => change(f.key, e.target.value)}>
        <option value="">—</option>
        {(f.options || []).concat(v && !(f.options || []).includes(v) ? [v] : []).map(o => <option key={o}>{o}</option>)}
      </select>);
    else if (f.type === 'textarea') control = <textarea id={id} rows={3} className={input} value={v} onChange={e => change(f.key, e.target.value)} />;
    else control = (
      <input id={id} className={input} value={v} onChange={e => change(f.key, e.target.value)}
        type={f.type === 'date' ? 'date' : 'text'} inputMode={f.type === 'number' ? 'decimal' : undefined}
        readOnly={f.key === 'Artwork ID' && !!edit?.['Artwork ID'] && rows.some(r => r['Artwork ID'] === edit['Artwork ID'])}
        placeholder={f.key === 'Artwork ID' ? 'Assigned automatically (FPS-…)' : undefined} />);
    return (
      <label key={f.key} htmlFor={id} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}>
        <span className="mb-1 block text-xs font-medium text-ink/65">{f.key}{f.computed ? ' (calculated)' : ''}</span>
        {control}
      </label>
    );
  }

  const notice = (busy || msg) && (
    <p className="mt-4 rounded-md bg-line/60 p-3 text-sm text-ink" role="status">{busy || msg}</p>
  );

  if (edit) {
    const images = (edit[IMAGE_FIELD] || '').split('\n').filter(Boolean);
    const siteThumb = thumbs[edit['Artwork ID']];
    return (
      <div>
        <div className="sticky top-0 z-10 -mx-5 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-paper px-5 py-3 sm:-mx-8 sm:px-8">
          <button className="text-sm text-ink/70 underline" onClick={() => { if (!dirty || confirm('Discard your unsaved changes?')) { setEdit(null); setDirty(false); setMsg(''); } }}>← All artworks</button>
          <h2 className="font-serif text-2xl text-ink">{edit['Title'] || 'New artwork'} {edit['Artwork ID'] && <span className="text-base text-ink/60">{edit['Artwork ID']}</span>} <Badge label={labels[edit['Artwork ID']]} /></h2>
          <div className="flex gap-2">
            {rows.some(r => r['Artwork ID'] === edit['Artwork ID']) && <button onClick={remove} className="rounded-md border border-red-300 px-4 py-2 text-sm text-red-800">Delete</button>}
            <button onClick={save} disabled={!!busy} className="rounded-md bg-ink px-5 py-2 text-sm text-white disabled:opacity-50">{dirty || !rows.some(r => r['Artwork ID'] === edit['Artwork ID']) ? 'Save' : 'Saved'}</button>
          </div>
        </div>
        {notice}
        <section className="mt-6">
          <h3 className="font-serif text-xl text-ink">Photos</h3>
          <p className="mt-1 text-xs text-ink/60">The first uploaded photo is the one the website uses, as it is: crop it to the image first.</p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            {siteThumb && !images.length && <img src={siteThumb} alt="" className="h-28 w-auto rounded border border-line" title="Photo currently on the website" />}
            {images.map(u => (
              <div key={u} className="relative">
                <img src={u} alt="" className="h-28 w-auto rounded border border-line" />
                <button className="absolute right-1 top-1 rounded bg-white/90 px-1.5 text-xs" title="Remove photo"
                  onClick={() => { const rest = images.filter(x => x !== u); setEdit(e => ({ ...(e || {}), [IMAGE_FIELD]: rest.join('\n'), 'Number of Images': String(rest.length) })); setDirty(true); }}>✕</button>
              </div>
            ))}
            <label className="cursor-pointer rounded-md border border-dashed border-ink/40 px-4 py-8 text-sm text-ink/70">
              + Add photos
              <input type="file" accept="image/*" multiple hidden onChange={e => { upload(e.target.files); e.target.value = ''; }} />
            </label>
          </div>
        </section>
        {registerSections.map(s => (
          <details key={s.title} open={OPEN_SECTIONS.has(s.title)} className="mt-6 rounded-lg border border-line bg-white/60 p-4">
            <summary className="cursor-pointer font-serif text-xl text-ink">{s.title}</summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">{s.fields.map(field)}</div>
          </details>
        ))}
        <div className="mt-8 flex justify-end">
          <button onClick={save} disabled={!!busy} className="rounded-md bg-ink px-6 py-2.5 text-sm text-white disabled:opacity-50">{dirty || !rows.some(r => r['Artwork ID'] === edit['Artwork ID']) ? 'Save' : 'Saved'}</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <select className="rounded-md border border-line bg-white px-3 py-2 text-sm" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="all">All statuses</option>
          {statuses.map(s => <option key={s}>{s}</option>)}
        </select>
        <input className="min-w-[12rem] flex-1 rounded-md border border-line bg-white px-3 py-2 text-sm" placeholder="Search title, size, notes…" value={q} onChange={e => setQ(e.target.value)} />
        <button onClick={() => open(null)} className="rounded-md bg-ink px-4 py-2 text-sm text-white">+ Add artwork</button>
        <a href="/api/admin/artworks/export/" className="rounded-md border border-ink/30 px-4 py-2 text-sm text-ink">Download spreadsheet</a>
      </div>
      <div className="mt-4"><PublishButton onStatus={setPub} /></div>
      {notice}
      <p className="mt-3 text-sm text-ink/65">{filtered.length} shown</p>
      {rows.length === 0 ? (
        <div className="mt-8 rounded-lg border border-dashed border-ink/30 p-8 text-center text-sm text-ink/70">
          <p>The register is empty. Start it with the artworks already on the website.</p>
          <button onClick={seed} className="mt-4 rounded-md bg-ink px-4 py-2 text-white">Add the website’s artworks</button>
        </div>
      ) : (
        <table className="mt-4 w-full text-left text-sm">
          <thead className="text-ink/65"><tr><th className="py-2 pr-3" /><th className="pr-3">ID</th><th className="pr-3">Title</th><th className="pr-3">Website</th><th className="pr-3">Status</th><th className="pr-3">Size</th><th className="pr-3">Price</th><th>Editions left</th></tr></thead>
          <tbody>
            {filtered.map(r => (
              <tr key={r['Artwork ID']} onClick={() => open(r)} className="cursor-pointer border-t border-line hover:bg-line/40">
                <td className="py-2 pr-3">{thumbOf(r) ? <img src={thumbOf(r)} alt="" className="h-12 w-16 rounded object-cover" /> : <div className="h-12 w-16 rounded bg-line" />}</td>
                <td className="pr-3 text-ink/70">{r['Artwork ID']}</td>
                <td className="pr-3 font-medium text-ink">{r['Title']}</td>
                <td className="pr-3"><Badge label={labels[r['Artwork ID']]} /></td>
                <td className="pr-3">{r['Status']}</td>
                <td className="pr-3">{size(r)}</td>
                <td className="pr-3">{r['Retail Price (AUD)'] ? `A$${Number(r['Retail Price (AUD)']).toLocaleString()}` : ''}</td>
                <td>{r['Editions Remaining'] ? `${r['Editions Remaining']} of ${r['Edition Size']}` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-8 text-xs text-ink/60">
        Status, Edition Size and Editions Sold go live on the website when you save (it can take a minute to show): set Status to Sold Out, or record every edition as sold, to close an edition; Reserved shows it as reserved. Prices come from the size and frame price table, not from here. New photos, titles, stories, sizes and new works go live when you press Publish to website (a new work needs a title and a photo; Work in Progress or Archived keeps it off the site).</p>
    </div>
  );
}
