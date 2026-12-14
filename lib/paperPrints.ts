// Paper prints: the entry-level way into Fifty Pages of Shades.
//
// Three fixed sheet sizes, each its own small numbered edition per work, separate
// from the canvas edition. Edit the numbers here to change them site-wide.
// Framework and the research behind it: reports/Fifty Pages - Paper Prints Framework.md
// (in the "claude code" folder). Sold counts live in data/paper-prints.json.
//
// Rules (what keeps a small print collectable rather than a poster):
// - Fixed sizes only. Never "any size": that is an open edition.
// - Each size's edition is set before the first sale and never raised.
// - Two artist's proofs per size, outside the numbered edition.
// - Every print is signed and numbered, with a certificate.
// - The photograph is never cropped: it is printed at its true shape with a white
//   border, so it suits a standard frame with a mat.
import sold from "@/data/paper-prints.json";
import type { Artwork } from "@/lib/catalog";

export type PaperSizeKey = "small" | "medium" | "large";

type PaperSizeDef = {
  key: PaperSizeKey;
  name: string;
  sheet: string;              // standard paper size, so off-the-shelf frames and mats fit
  sheetCm: [number, number];  // short x long side of the sheet
  borderCm: number;           // minimum white border around the image
  edition: number;            // numbered prints per work in this size
  price: number;              // launch price, unframed, AUD incl. GST
  step: number;               // price rise once half the edition has sold
};

export const PAPER_SIZES: PaperSizeDef[] = [
  { key: "small", name: "Small", sheet: "A4", sheetCm: [21, 29.7], borderCm: 2.5, edition: 25, price: 150, step: 25 },
  { key: "medium", name: "Medium", sheet: "A3", sheetCm: [29.7, 42], borderCm: 3, edition: 15, price: 295, step: 50 },
  { key: "large", name: "Large", sheet: "A2", sheetCm: [42, 59.4], borderCm: 4, edition: 10, price: 495, step: 100 },
];

export const PAPER = {
  // Placeholder wording until Nick picks the paper (see the framework report).
  paper: "Archival cotton-rag fine-art paper",
  inks: "Pigment inks",
  artistProofs: 2,
  shippingAU: 19,
  framingNote: "Unframed. Fits a standard frame with a mat; we can frame it for you on request.",
};

export type PaperOption = {
  key: PaperSizeKey; name: string; sheet: string;
  sheetLabel: string;   // e.g. "A4 sheet, 21 x 29.7 cm"
  imageLabel: string;   // e.g. "image 16 x 16 cm"
  edition: number; sold: number; remaining: number;
  price: number;
};

const half = (n: number) => Math.round(n * 2) / 2; // to the nearest 0.5 cm
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Image size on a sheet: the work at its true shape, as large as the border allows. */
function imageOnSheet(pixels: { w: number; h: number }, def: PaperSizeDef): [number, number] {
  const landscape = pixels.w > pixels.h * 1.05;
  const [sw, sh] = landscape ? [def.sheetCm[1], def.sheetCm[0]] : def.sheetCm;
  const maxW = sw - 2 * def.borderCm, maxH = sh - 2 * def.borderCm;
  const scale = Math.min(maxW / pixels.w, maxH / pixels.h);
  return [half(pixels.w * scale), half(pixels.h * scale)];
}

const soldCounts = sold as Record<string, Partial<Record<PaperSizeKey, number>>>;

/** The three paper options for a work, with live edition counts and prices. */
export function paperOptions(a: Pick<Artwork, "slug" | "pixels">): PaperOption[] {
  return PAPER_SIZES.map((def) => {
    const n = Math.min(soldCounts[a.slug]?.[def.key] ?? 0, def.edition);
    const [w, h] = imageOnSheet(a.pixels, def);
    return {
      key: def.key, name: def.name, sheet: def.sheet,
      sheetLabel: `${def.sheet} sheet, ${fmt(def.sheetCm[0])} x ${fmt(def.sheetCm[1])} cm`,
      imageLabel: `image ${fmt(w)} x ${fmt(h)} cm`,
      edition: def.edition, sold: n, remaining: def.edition - n,
      price: def.price + (n >= Math.ceil(def.edition / 2) ? def.step : 0),
    };
  });
}

/** Lowest paper price currently available for a work (null if every size has sold out). */
export function paperFrom(a: Pick<Artwork, "slug" | "pixels">): number | null {
  const open = paperOptions(a).filter((o) => o.remaining > 0);
  return open.length ? Math.min(...open.map((o) => o.price)) : null;
}

/** Launch price of the smallest size, for "from" wording across the site. */
export const PAPER_FROM = PAPER_SIZES[0].price;
