// Shopify Storefront API, for buying paper prints. Server only: it uses the private token.
//
// One Shopify store ("Nick Brand Photography", mfhgny-m0) sells all of Nick's work. This
// site reads it through its own Headless storefront, "Fifty Pages of Shades", and only
// trusts products tagged "site-fifty-pages". Paper-print products are made by
// scripts/build-shopify-csv.mjs: handle "<slug>-paper-print", variant SKUs FPS-<SLUG>-A4/A3/A2,
// stock = prints left. Shopify's price and stock win over lib/paperPrints.ts once they exist.
//
// Vercel env vars (Nick adds these himself, from Shopify → Headless → Fifty Pages of Shades
// → Storefront API → Manage): SHOPIFY_STORE_DOMAIN (mfhgny-m0.myshopify.com) and
// SHOPIFY_STOREFRONT_PRIVATE_TOKEN. Without them the site falls back to "Enquire".

const API_VERSION = "2026-10";
const SITE_TAG = "site-fifty-pages";
const domain = process.env.SHOPIFY_STORE_DOMAIN;
const token = process.env.SHOPIFY_STOREFRONT_PRIVATE_TOKEN;

export const shopifyConfigured = Boolean(domain && token);

async function storefront<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  if (!shopifyConfigured) throw new Error("Shopify is not configured");
  const res = await fetch(`https://${domain}/api/${API_VERSION}/graphql.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Shopify-Storefront-Private-Token": token! },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Shopify responded ${res.status}`);
  const json = (await res.json()) as { data?: T; errors?: { message: string; extensions?: { code?: string } }[] };
  if (json.errors?.length) {
    // A missing optional permission (stock counts) nulls just that field: keep the rest.
    const onlyAccess = json.data && json.errors.every((e) => e.extensions?.code === "ACCESS_DENIED");
    if (!onlyAccess) throw new Error(json.errors.map((e) => e.message).join("; "));
  }
  return json.data as T;
}

export type PaperStock = { variantId: string; price: number; remaining: number | null; available: boolean };

/** Shopify's paper-print variants for a work, keyed by sheet ("A4", "A3", "A2"). Null if not in Shopify. */
export async function paperStock(slug: string): Promise<Record<string, PaperStock> | null> {
  const data = await storefront<{
    product: null | {
      tags: string[];
      variants: { nodes: { id: string; sku: string | null; availableForSale: boolean; quantityAvailable: number | null; price: { amount: string } }[] };
    };
  }>(
    `query Paper($handle: String!) {
      product(handle: $handle) {
        tags
        variants(first: 10) { nodes { id sku availableForSale quantityAvailable price { amount } } }
      }
    }`,
    { handle: `${slug}-paper-print` },
  );
  const p = data.product;
  if (!p || !p.tags.includes(SITE_TAG)) return null;
  const out: Record<string, PaperStock> = {};
  for (const v of p.variants.nodes) {
    const sheet = (v.sku || "").split("-").pop()?.toUpperCase();
    if (!sheet || !/^A[0-9]$/.test(sheet)) continue;
    out[sheet] = { variantId: v.id, price: Number(v.price.amount), remaining: v.quantityAvailable, available: v.availableForSale };
  }
  return Object.keys(out).length ? out : null;
}

/** A one-item Shopify cart; returns its checkout address. */
export async function checkoutFor(variantId: string): Promise<string> {
  const data = await storefront<{ cartCreate: { cart: { checkoutUrl: string } | null; userErrors: { message: string }[] } }>(
    `mutation Buy($lines: [CartLineInput!]) {
      cartCreate(input: { lines: $lines, buyerIdentity: { countryCode: AU } }) { cart { checkoutUrl } userErrors { message } }
    }`,
    { lines: [{ merchandiseId: variantId, quantity: 1 }] },
  );
  const { cart, userErrors } = data.cartCreate;
  if (userErrors.length || !cart) throw new Error(userErrors.map((e) => e.message).join("; ") || "No cart");
  return cart.checkoutUrl;
}
