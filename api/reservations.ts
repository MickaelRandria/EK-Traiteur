import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { cakesIn, closedCateringDates, interestOptions, type Interest, closedCateringMessage, closingTime, fewLeftMessage, normalizePhone, price,
  remainingCakes, soldOutMessage, statuses, type Order } from "../src/reservations.js";
import { recipes } from "../src/noel/recipes.js";
import { MENU_DATA } from "../src/data/menuData.js";
import { describeEvent, getMinEventDate, isQuoteItem, MIN_PIECES_PER_VARIETY, OCCASIONS, RECEPTION_FORMATS } from "../src/utils/order.js";

// source : empreinte salée de l’adresse IP, gardée seulement pour limiter les envois.
type Entry = Order & { requestId: string; source?: string };
const path = "reservations/commandes.json";

async function loadOrders() {
  const result = await get(path, { access: "private", useCache: false });
  if (!result) return { orders: [] as Entry[], etag: undefined };
  if (!result.stream || !result.blob.etag) throw new Error("Missing data");
  const orders: Entry[] = await new Response(result.stream).json();
  if (!Array.isArray(orders)) throw new Error("Invalid collection");
  return { orders, etag: result.blob.etag };
}

async function saveOrders(orders: Entry[], etag?: string) {
  await put(path, JSON.stringify(orders), {
    access: "private", addRandomSuffix: false, contentType: "application/json",
    allowOverwrite: !!etag, ifMatch: etag,
  });
}

function reply(data: object, status = 200) {
  return Response.json(data, { status, headers: {
    "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
  } });
}
const error = (message: string, status = 400) => reply({ error: message }, status);
const text = (value: unknown) => typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
const list = (orders: Entry[]) => reply({ orders: orders.map(({ requestId, source, ...order }) => order) });
const receipt = ({ reference, total, kind }: Entry, status = 200) =>
  reply(kind === "noel" ? { reference, total } : { reference }, status);

const MINUTE = 60_000;

function sourceOf(request: Request) {
  const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0];
  const salt = process.env.ENA_ADMIN_SHA256;
  if (!ip?.trim() || !salt) return undefined;
  return createHash("sha256").update(salt + ip.trim()).digest("base64url").slice(0, 16);
}

function authorized(request: Request) {
  const secret = process.env.ENA_ADMIN_SHA256?.trim();
  const key = request.headers.get("authorization")?.match(/^Bearer ([\w-]{24,128})$/)?.[1];
  if (!key || !secret || !/^[a-f0-9]{64}$/.test(secret)) return false;
  return timingSafeEqual(createHash("sha256").update(key).digest(), Buffer.from(secret, "hex"));
}

function parseOrder(data: Record<string, unknown>, now: number): Entry | Response {
  const { counts, delivery, requestId } = data;
  if (typeof requestId !== "string" || !/^[a-f0-9]{32}$/.test(requestId))
    return error("Rouvrez la réservation et réessayez.");
  if (typeof delivery !== "boolean") return error("Choisissez le mode de remise.");
  const name = text(data.name);
  const phone = normalizePhone(text(data.phone));
  const address = delivery ? text(data.address) : "";
  if (name.length < 2 || name.length > 100 || !/\p{L}/u.test(name))
    return error("Indiquez votre nom.");
  if (!phone)
    return error("Vérifiez votre numéro de téléphone et son indicatif.");
  if (delivery && (address.length < 6 || address.length > 250))
    return error("Indiquez votre adresse complète avec la ville.");
  const common = {
    requestId, delivery, name, phone, address,
    reference: "EK-" + randomBytes(5).toString("hex").toUpperCase(),
    created: now, status: "pending" as const,
  };
  if (data.kind === "noel") {
    if (!Array.isArray(counts) || counts.length !== recipes.length || !counts.some(Boolean) ||
        !counts.every(n => Number.isInteger(n) && n >= 0 && n <= 99)) return error("Vérifiez votre sélection.");
    const items = recipes.flatMap(({name}, i) => counts[i] ? [{name, quantity: counts[i]}] : []);
    // Le total est toujours recalculé ici : le navigateur n’envoie que les quantités.
    return { ...common, kind: "noel", date: "2026-12-24", items, total: price(counts, delivery) };
  }
  const { date, items } = data;
  if (data.kind !== "traiteur" || !Array.isArray(items) || !items.length || items.length > MENU_DATA.length)
    return error("Vérifiez votre sélection.");
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < getMinEventDate(now) ||
      !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date)
    return error("Vérifiez la date de votre réception.");
  if (closedCateringDates.includes(date)) return error(closedCateringMessage);
  const email = text(data.email), notes = text(data.notes);
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))
    return error("Vérifiez votre adresse e-mail.");
  if (notes.length > 800) return error("Limitez vos précisions à 800 caractères.");
  const lines: Order["items"] = [];
  let cents = 0;
  const seen = new Set<string>();
  for (const line of items) {
    const item = MENU_DATA.find(product => product.id === line?.id);
    const qty = line?.quantity;
    if (!item || seen.has(item.id) || !Number.isInteger(qty) || qty > 99999 ||
        qty < (isQuoteItem(item) ? 1 : MIN_PIECES_PER_VARIETY))
      return error("Vérifiez les quantités de votre sélection.");
    seen.add(item.id);
    cents += Math.round(item.price * 100) * qty;
    lines.push({ name: item.name, quantity: qty, quote: isQuoteItem(item) });
  }
  let event: string | undefined;
  if (data.event) {
    const { guests, format, occasion } = data.event as Record<string, any>;
    if (!Number.isInteger(guests) || guests < 1 || guests > 99999 ||
        !OCCASIONS.some(o => o.id === occasion) || !RECEPTION_FORMATS.some(f => f.id === format))
      return error("Vérifiez les détails de la réception.");
    event = describeEvent({ guests, format, occasion });
  }
  return { ...common, kind: "traiteur", date, items: lines, total: cents / 100, email, notes, event };
}

// A single, small order register. Re-read on a concurrent write to avoid
// losing another reservation or a change Ena just made.
// Seule la personne qui vient de commander peut ajouter ses envies :
// il faut la référence et le requestId secret de sa demande de bûches.
type Store = { read: typeof loadOrders; write: typeof saveOrders };
async function addInterests(body: Record<string, unknown>, { read, write }: Store) {
  const { reference, requestId, interests } = body;
  const allowed: readonly string[] = interestOptions.map(o => o.id);
  if (typeof reference !== "string" || typeof requestId !== "string" || !/^[a-f0-9]{32}$/.test(requestId) ||
      !Array.isArray(interests) || !interests.length || new Set(interests).size !== interests.length ||
      !interests.every(i => typeof i === "string" && allowed.includes(i)))
    return error("Choix invalide.");
  for (let attempt = 0; attempt < 4; attempt++) {
    const { orders, etag } = await read();
    const order = orders.find(o => o.reference === reference && o.kind === "noel");
    if (!order || order.requestId?.length !== 32 ||
        !timingSafeEqual(Buffer.from(order.requestId), Buffer.from(requestId)))
      return error("Demande introuvable.", 404);
    order.interests = allowed.filter(i => interests.includes(i)) as Interest[];
    try {
      await write(orders, etag);
      return reply({ interests: order.interests });
    } catch (reason) {
      if (etag && !(reason instanceof BlobPreconditionFailedError)) throw reason;
    }
  }
  return error("La liste est en cours de modification. Réessayez.", 409);
}

export async function handle(request: Request, read = loadOrders, write = saveOrders, now = Date.now()) {
  const method = request.method;
  if (!["GET", "POST", "PATCH", "DELETE"].includes(method)) return error("Méthode inconnue.", 405);
  // Lecture publique : seulement le nombre de bûches restantes, aucune donnée client.
  if (method === "GET" && new URL(request.url).searchParams.has("remaining"))
    return reply({ remaining: remainingCakes((await read()).orders) });
  if (method !== "POST" && !authorized(request)) return error("Code d’accès incorrect.", 401);
  if (method === "GET") return list((await read()).orders);
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
      request.headers.get("sec-fetch-site") === "cross-site") return error("Requête refusée.", 403);
  const raw = await request.text();
  if (raw.length > 4096) return error("Demande trop longue.", 413);
  let body;
  try { body = JSON.parse(raw); } catch { return error("Demande illisible."); }
  if (!body || typeof body !== "object") return error("Demande invalide.");
  if (method === "POST" && "interests" in body) return addInterests(body, { read, write });
  const entry = method === "POST" ? parseOrder(body, now) : null;
  if (entry instanceof Response) return entry;
  if (entry) entry.source = sourceOf(request);
  if (method === "PATCH" && (typeof body.status !== "string" || !Object.hasOwn(statuses, body.status))) return error("Statut inconnu.");

  for (let attempt = 0; attempt < 4; attempt++) {
    const { orders, etag } = await read();
    if (entry) {
      const existing = orders.find(item => item.requestId === entry.requestId);
      if (existing) return receipt(existing);
      if (entry.kind === 'noel' && now >= closingTime) return error("Les réservations de Noël 2026 sont closes.", 410);
      if (entry.kind === "noel") {
        // Vérifié après chaque relecture : deux demandes simultanées ne dépassent pas le stock.
        const left = remainingCakes(orders);
        if (cakesIn(entry) > left)
          return reply({ error: left ? fewLeftMessage(left) : soldOutMessage, remaining: left }, 409);
      }
      const recent = orders.filter(o => now - o.created < 60 * MINUTE);
      if (recent.filter(o => normalizePhone(o.phone) === entry.phone && now - o.created < 10 * MINUTE).length >= 3 ||
          (entry.source && recent.filter(o => o.source === entry.source).length >= 6))
        return error("Plusieurs demandes ont déjà été reçues. Réessayez plus tard ou appelez Ena.", 429);
      if (recent.filter(o => now - o.created < 10 * MINUTE).length >= 60)
        return error("Beaucoup de demandes arrivent en ce moment. Réessayez dans dix minutes.", 429);
      orders.unshift(entry);
    } else {
      const index = orders.findIndex(o => o.reference === body.reference);
      if (index < 0) return error("Demande introuvable. Actualisez la liste.", 404);
      const target = orders[index];
      if (method === "PATCH" && target.kind === "noel" && target.status === "cancelled" && body.status !== "cancelled") {
        const left = remainingCakes(orders);
        if (cakesIn(target) > left)
          return error(`Impossible de réactiver cette demande : elle compte ${cakesIn(target)} bûche${cakesIn(target) > 1 ? "s" : ""} et il en reste ${left}.`, 409);
      }
      if (method === "DELETE") orders.splice(index, 1);
      else orders[index].status = body.status;
    }
    try {
      await write(orders, etag);
      return entry ? receipt(entry, 201) : list(orders);
    } catch (reason) {
      if (etag && !(reason instanceof BlobPreconditionFailedError)) throw reason;
    }
  }
  return error("La liste est en cours de modification. Réessayez.", 409);
}

export default {
  async fetch(request: Request) {
    try {
      return await handle(request);
    } catch (cause) {
      console.error("Reservations unavailable", cause instanceof Error ? cause.name : "unknown");
      return error("Enregistrement indisponible. Réessayez dans un instant.", 503);
    }
  },
};
