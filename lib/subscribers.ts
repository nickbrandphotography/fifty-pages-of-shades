// Email list: people who asked for "the answer to this month's guess" or joined the book waitlist.
// Saved in the shared Upstash database under fps:sub:* (listed at /admin). Keyed by email, so signing
// up twice just adds the new list to the same person.
import { redis, pipeline, storeEnabled } from "@/lib/redis";

export type ListName = "guess" | "book" | "prints";
export const LISTS: ListName[] = ["guess", "book", "prints"];

export interface Subscriber { email: string; lists: string; page: string; createdAt: number }

const KEY = (email: string) => `fps:sub:${email}`;
const INDEX = "fps:sub:index";

export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 254;

export async function addSubscriber(email: string, list: ListName, page: string): Promise<boolean> {
  if (!storeEnabled) return false;
  const e = email.trim().toLowerCase();
  const existing: string | null = await redis(["HGET", KEY(e), "lists"]);
  const lists = Array.from(new Set([...(existing ? existing.split(",") : []), list])).join(",");
  const now = Date.now();
  await pipeline([
    ["HSET", KEY(e), "email", e, "lists", lists, "page", page.slice(0, 200)],
    ["HSETNX", KEY(e), "createdAt", String(now)],
    ["ZADD", INDEX, "NX", now, e],
  ]);
  return true;
}

export async function listSubscribers(limit = 2000): Promise<Subscriber[]> {
  if (!storeEnabled) return [];
  const ids: string[] = (await redis(["ZREVRANGE", INDEX, 0, limit - 1])) || [];
  if (!ids.length) return [];
  const rows = await pipeline(ids.map((id) => ["HGETALL", KEY(id)]));
  return rows.map((r: string[]) => {
    const o: Record<string, string> = {};
    for (let i = 0; i < (r?.length || 0); i += 2) o[r[i]] = r[i + 1];
    return { email: o.email || "", lists: o.lists || "", page: o.page || "", createdAt: Number(o.createdAt) || 0 };
  }).filter((s) => s.email);
}
