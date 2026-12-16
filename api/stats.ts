import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { authorized } from "./reservations.js";
import { dayOf, statEvents, type StatEvent, type Stats } from "../src/stats.js";

// Totaux par jour, sans aucune donnée de visiteur. Stockés à côté du registre, en privé.
const path = "reservations/statistiques.json";

async function loadStats() {
  const result = await get(path, { access: "private", useCache: false });
  if (!result) return { stats: undefined as Stats | undefined, etag: undefined };
  if (!result.stream || !result.blob.etag) throw new Error("Missing data");
  const stats: Stats = await new Response(result.stream).json();
  if (!stats || typeof stats.days !== "object") throw new Error("Invalid stats");
  return { stats, etag: result.blob.etag };
}

async function saveStats(stats: Stats, etag?: string) {
  await put(path, JSON.stringify(stats), {
    access: "private", addRandomSuffix: false, contentType: "application/json",
    allowOverwrite: !!etag, ifMatch: etag,
  });
}

const reply = (data: object, status = 200) => Response.json(data, { status, headers: {
  "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
} });

export async function handle(request: Request, read = loadStats, write = saveStats, now = Date.now()) {
  if (request.method === "GET") {
    if (!authorized(request)) return reply({ error: "Code d’accès incorrect." }, 401);
    const { stats } = await read();
    return reply(stats ?? { since: dayOf(now), days: {} });
  }
  if (request.method !== "POST") return reply({ error: "Méthode inconnue." }, 405);
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
      request.headers.get("sec-fetch-site") === "cross-site") return reply({ error: "Requête refusée." }, 403);
  const raw = await request.text();
  if (raw.length > 200) return reply({ error: "Requête trop longue." }, 413);
  let event: unknown;
  try { event = JSON.parse(raw)?.event; } catch { /* illisible */ }
  if (typeof event !== "string" || !Object.hasOwn(statEvents, event)) return reply({ error: "Événement inconnu." }, 400);
  const day = dayOf(now);
  for (let attempt = 0; attempt < 5; attempt++) {
    const { stats, etag } = await read();
    const next: Stats = stats ?? { since: day, days: {} };
    const counts = next.days[day] ??= {};
    counts[event as StatEvent] = (counts[event as StatEvent] ?? 0) + 1;
    try {
      await write(next, etag);
      return reply({ ok: true });
    } catch (reason) {
      if (etag && !(reason instanceof BlobPreconditionFailedError)) throw reason;
    }
  }
  return reply({ error: "Réessayez." }, 409);
}

export default {
  async fetch(request: Request) {
    try {
      return await handle(request);
    } catch (cause) {
      console.error("Stats unavailable", cause instanceof Error ? cause.name : "unknown");
      return reply({ error: "Indisponible." }, 503);
    }
  },
};
