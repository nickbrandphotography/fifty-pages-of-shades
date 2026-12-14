// Builds shopify/paper-prints-import.csv: one Shopify product per work, with one
// variant per paper size (Shopify admin → Products → Import).
//
// Follows the store's conventions (see nickbrand-art docs/HANDOVER.md): tag
// "site-fifty-pages" so only this site shows them, "limited-edition", one option
// "Edition", stock = prints left. The site finds each variant by its SKU,
// FPS-<slug>-A4 / -A3 / -A2, so don't change SKUs in Shopify.
//
// SIZES must match PAPER_SIZES in lib/paperPrints.ts.
//
// Run: node scripts/build-shopify-csv.mjs
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SITE = 'https://www.fiftypagesofshades.com';
const SIZES = [
  { sheet: 'A4', dims: '21 × 29.7 cm', edition: 25, price: 150, grams: 250 },
  { sheet: 'A3', dims: '29.7 × 42 cm', edition: 15, price: 295, grams: 400 },
  { sheet: 'A2', dims: '42 × 59.4 cm', edition: 10, price: 495, grams: 600 },
];
const columns = [
  'Handle', 'Title', 'Body (HTML)', 'Vendor', 'Type', 'Tags', 'Published',
  'Option1 Name', 'Option1 Value',
  'Variant SKU', 'Variant Grams', 'Variant Inventory Tracker', 'Variant Inventory Qty',
  'Variant Inventory Policy', 'Variant Fulfillment Service', 'Variant Price',
  'Variant Requires Shipping', 'Variant Taxable',
  'Image Src', 'Image Position', 'Image Alt Text',
  'SEO Title', 'SEO Description', 'Status',
];
const esc = (v) => (v === undefined || v === null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const shape = (p) => (p.w / p.h >= 1.05 ? 'landscape' : p.w / p.h > 1 / 1.05 ? 'square' : 'portrait');

const { artworks } = JSON.parse(await readFile('data/catalog.json', 'utf8'));
const rows = [];
for (const a of artworks) {
  const handle = `${a.slug}-paper-print`;
  const body = [
    `<p>${a.description}</p>`,
    `<p>${a.title} from Fifty Pages of Shades by Nick Brand, as a signed and numbered paper print on archival cotton-rag fine-art paper. The photograph is printed at its true shape with a white border, never cropped, ready for a standard frame and mat. Each size is its own small edition, numbered separately from the canvas edition, with a signed certificate of authenticity.</p>`,
    `<p>Unframed. A4 and A3 ship flat; A2 ships rolled.</p>`,
  ].join('');
  const product = {
    Handle: handle,
    Title: `${a.title} — signed paper print`,
    'Body (HTML)': body,
    Vendor: 'Nick Brand',
    Type: 'Paper print',
    Tags: ['site-fifty-pages', 'limited-edition', 'black-and-white', 'paper-print', shape(a.pixels)].join(', '),
    Published: 'FALSE', // keeps it off Shopify's own Online Store; publish to the Fifty Pages storefront instead
    'Image Src': `${SITE}${a.image}`,
    'Image Position': 1,
    'Image Alt Text': `${a.title}, black-and-white abstract photograph by Nick Brand. ${a.alt}`,
    'SEO Title': `${a.title} signed paper print | Fifty Pages of Shades`,
    'SEO Description': `Signed, numbered paper print of ${a.title} by Nick Brand, in A4, A3 and A2 small editions. From $${SIZES[0].price}.`,
    Status: 'active',
  };
  SIZES.forEach((s, i) => {
    const v = {
      'Option1 Name': 'Edition',
      'Option1 Value': `${s.sheet} (${s.dims}), edition of ${s.edition}`,
      'Variant SKU': `FPS-${a.slug}-${s.sheet}`.toUpperCase(),
      'Variant Grams': s.grams,
      'Variant Inventory Tracker': 'shopify',
      'Variant Inventory Qty': s.edition,
      'Variant Inventory Policy': 'deny',
      'Variant Fulfillment Service': 'manual',
      'Variant Price': s.price,
      'Variant Requires Shipping': 'TRUE',
      'Variant Taxable': 'TRUE',
    };
    rows.push(i === 0 ? { ...product, ...v } : { Handle: handle, ...v });
  });
}
await mkdir('shopify', { recursive: true });
await writeFile('shopify/paper-prints-import.csv', [columns.join(','), ...rows.map((r) => columns.map((c) => esc(r[c])).join(','))].join('\n') + '\n');
console.log(`shopify/paper-prints-import.csv: ${artworks.length} products, ${rows.length} variants`);
