// Writes creator, copyright, credit and caption metadata (XMP, read by Google
// Images, Pinterest, Lightroom and most photo tools) into the site's JPGs:
// every artwork and thumbnail, every room mock-up, and the About portrait.
// Runs before build-image-variants (predev / prebuild), so works added later
// through the Artwork Register are covered too.
//
// The XMP block is spliced into the file's bytes, so the photo itself is never
// re-encoded and loses no quality. A file whose block is already up to date is
// left untouched (same bytes, same modified time), so nothing is rebuilt.
//
// Captions come from data/catalog.json and data/mockups.json, the same text the
// site uses for alt text.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const SITE = 'https://www.fiftypagesofshades.com';
const CREATOR = 'Nick Brand';
const CREDIT = 'Nick Brand / Fifty Pages of Shades';
const RIGHTS = '© Nick Brand. All rights reserved. Prints are sold as limited editions through fiftypagesofshades.com.';
const CONTACT = `${SITE}/contact/`;
const XMP_HEADER = Buffer.from('http://ns.adobe.com/xap/1.0/\0', 'latin1');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const altFor = (a) => `${a.title}, black-and-white abstract photograph by Nick Brand. ${a.alt}`;

/** One XMP packet: Dublin Core, IPTC Core, Photoshop and XMP Rights fields. */
function xmpPacket({ title, caption, page }) {
  const alt = (v) => `<rdf:Alt><rdf:li xml:lang="x-default">${esc(v)}</rdf:li></rdf:Alt>`;
  return `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about=""
    xmlns:dc="http://purl.org/dc/elements/1.1/"
    xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/"
    xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/"
    xmlns:Iptc4xmpCore="http://iptc.org/std/Iptc4xmpCore/1.0/xmlns/"
    xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/"
    xmlns:plus="http://ns.useplus.org/ldf/xmp/1.0/"
    photoshop:Credit="${esc(CREDIT)}"
    photoshop:Source="${esc(SITE)}"
    photoshop:City="Sydney"
    photoshop:State="NSW"
    photoshop:Country="Australia"
    xmpRights:Marked="True"
    xmpRights:WebStatement="${esc(page)}">
   <dc:title>${alt(title)}</dc:title>
   <dc:description>${alt(caption)}</dc:description>
   <dc:creator><rdf:Seq><rdf:li>${esc(CREATOR)}</rdf:li></rdf:Seq></dc:creator>
   <dc:rights>${alt(RIGHTS)}</dc:rights>
   <Iptc4xmpCore:AltTextAccessibility>${alt(caption)}</Iptc4xmpCore:AltTextAccessibility>
   <Iptc4xmpCore:CreatorContactInfo rdf:parseType="Resource">
    <Iptc4xmpCore:CiUrlWork>${esc(SITE)}</Iptc4xmpCore:CiUrlWork>
    <Iptc4xmpCore:CiAdrCity>Sydney</Iptc4xmpCore:CiAdrCity>
    <Iptc4xmpCore:CiAdrCtry>Australia</Iptc4xmpCore:CiAdrCtry>
   </Iptc4xmpCore:CreatorContactInfo>
   <plus:Licensor><rdf:Seq><rdf:li rdf:parseType="Resource">
    <plus:LicensorName>${esc(CREATOR)}</plus:LicensorName>
    <plus:LicensorURL>${esc(CONTACT)}</plus:LicensorURL>
   </rdf:li></rdf:Seq></plus:Licensor>
  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

/** Return the JPEG with any existing XMP block replaced by `packet` (no re-encode). */
function withXmp(buf, packet) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('not a JPEG');
  const body = Buffer.concat([XMP_HEADER, Buffer.from(packet, 'utf8')]);
  if (body.length + 2 > 0xffff) throw new Error('XMP too large');
  const seg = Buffer.concat([Buffer.from([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 0xff]), body]);

  // Walk the header segments: keep everything except an old XMP block, and
  // put the new one straight after the JFIF/EXIF (APP0/APP1) segments.
  const parts = [buf.subarray(0, 2)];
  let i = 2, inserted = false;
  while (i < buf.length && buf[i] === 0xff) {
    const marker = buf[i + 1];
    if (marker === 0xda || marker === 0xd9) break; // image data starts
    const len = buf.readUInt16BE(i + 2);
    const s = buf.subarray(i, i + 2 + len);
    const isXmp = marker === 0xe1 && s.subarray(4, 4 + XMP_HEADER.length).equals(XMP_HEADER);
    if (!inserted && marker !== 0xe0 && !(marker === 0xe1 && !isXmp)) { parts.push(seg); inserted = true; }
    if (!isXmp) parts.push(s);
    i += 2 + len;
  }
  if (!inserted) parts.push(seg);
  parts.push(buf.subarray(i));
  return Buffer.concat(parts);
}

const catalog = JSON.parse(await readFile('data/catalog.json', 'utf8'));
const mockups = JSON.parse(await readFile('data/mockups.json', 'utf8'));
const bySlug = new Map(catalog.artworks.map((a) => [a.slug, a]));

const targets = [];
for (const a of catalog.artworks) {
  const page = `${SITE}/artworks/${a.slug}/`;
  const meta = { title: `${a.title} — Nick Brand`, caption: altFor(a), page };
  targets.push([a.image, meta], [a.thumb, meta]);
}
for (const m of mockups) {
  const a = bySlug.get(m.artworkSlug);
  targets.push([m.image, {
    title: `${a ? a.title : m.artworkSlug} in a ${m.room.toLowerCase()} — Nick Brand`,
    caption: m.alt,
    page: `${SITE}/artworks/${m.artworkSlug}/`,
  }]);
}
targets.push(['/about/nick-brand.jpg', {
  title: 'Nick Brand, fine art photographer',
  caption: 'Nick Brand, fine art photographer, Sydney',
  page: `${SITE}/about/`,
}]);

let written = 0, same = 0, missing = 0;
for (const [url, meta] of targets) {
  const file = path.join('public', ...url.split('/').filter(Boolean));
  let buf;
  try { buf = await readFile(file); } catch { missing++; continue; }
  const out = withXmp(buf, xmpPacket(meta));
  if (out.equals(buf)) { same++; continue; }
  await writeFile(file, out);
  written++;
}
console.log(`image metadata: ${written} written, ${same} up to date${missing ? `, ${missing} missing` : ''}`);
