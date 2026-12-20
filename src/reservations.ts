import type { Channel } from "./stats";
// Commandes et questions par message : Instagram uniquement (pas de téléphone ni de WhatsApp).
// ig.me/m/… ouvre directement la conversation dans l’appli Instagram.
export const instagramHandle = "@enaskitchen._";
export const instagramDM = "https://ig.me/m/enaskitchen._";
export const closingTime = Date.parse("2026-12-22T00:00:00+01:00");
// Une bûche = 8 parts à 5 € : on communique à la part.
export const parts = 8;
export const partPrice = 5;
export const unitPrice = parts * partPrice;
export const deliveryFee = 5;

// Toutes les bûches au même prix. Dès 3 bûches dans une même commande, la livraison est offerte.
export const freeDeliveryFrom = 3;

export const countCakes = (counts: number[]) => counts.reduce((a, b) => a + b, 0);

// Stock du 24 décembre : 15 bûches, tous parfums et tous clients confondus.
// Seules les demandes acceptées par Ena (« Confirmée ») comptent. Rien n’est bloqué à 15 :
// les demandes suivantes arrivent quand même et Ena décide si elle peut les prendre.
export const maxCakes = 15;
// Le compteur « Plus que X bûches » ne s’affiche qu’à partir de 5 bûches restantes ou moins.
// Au-dessus, aucun chiffre n’est montré au public (ni restant, ni total).
export const lowStockFrom = 5;
export const cakesIn = (order: Pick<Order, "items">) => order.items.reduce((n, i) => n + i.quantity, 0);
export const cakesWith = (orders: Pick<Order, "kind" | "status" | "items">[], status: Order["status"]) =>
  orders.reduce((n, o) => o.kind === "noel" && o.status === status ? n + cakesIn(o) : n, 0);
export const cakesAccepted = (orders: Pick<Order, "kind" | "status" | "items">[]) => cakesWith(orders, "confirmed");
export const remainingCakes = (orders: Pick<Order, "kind" | "status" | "items">[]) =>
  Math.max(0, maxCakes - cakesAccepted(orders));
export const fullMessage = `Toutes les bûches sont réservées. Votre demande reste possible, sous réserve d’acceptation par Ena.`;
export const beyondMessage = (left: number) => `Au-delà de ${left} bûche${left > 1 ? "s" : ""}, votre demande est sous réserve d’acceptation par Ena.`;

// Le 24 décembre est réservé aux bûches : pas de commande traiteur ce jour-là.
export const closedCateringDates = ["2026-12-24"];
export const closedCateringMessage = "Le 24 décembre est réservé aux bûches de Noël. Choisissez une autre date.";
export const deliveryCost = (count: number) => count && count < freeDeliveryFrom ? deliveryFee : 0;

export function price(counts: number[], delivery: boolean) {
  const count = countCakes(counts);
  return count * unitPrice + (delivery ? deliveryCost(count) : 0);
}

// Un même numéro s’écrit 06…, +33 6…, 0033 6… ou +33 06… : on garde une seule forme (+33612345678).
export function normalizePhone(value: string) {
  let phone = value.replace(/[\s.()\/-]/g, "");
  if (phone.startsWith("00")) phone = "+" + phone.slice(2);
  if (/^0[1-9]\d{8}$/.test(phone)) phone = "+33" + phone.slice(1);
  if (/^\+330[1-9]\d{8}$/.test(phone)) phone = "+33" + phone.slice(4);
  return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : "";
}

// Affichage : +33612345678 → 06 12 34 56 78 ; les numéros étrangers restent tels quels.
export const formatPhone = (phone: string) => {
  const local = normalizePhone(phone).match(/^\+33(\d{9})$/)?.[1];
  return local ? ("0" + local).replace(/(\d{2})(?=\d)/g, "$1 ") : phone;
};

// Petit sondage facultatif après une commande de bûches : pour quelle occasion les clients
// aimeraient retrouver Ena’s Kitchen. Rien n’est ajouté à la commande, rien n’est à payer.
// Les anciennes réponses (galette, crêpes) restent dans le registre mais ne sont plus affichées.
export const interestOptions = [
  { id: "saint-valentin", label: "Saint-Valentin", short: "Saint-Valentin" },
  { id: "paques", label: "Pâques", short: "Pâques" },
  { id: "fete-des-meres", label: "Fête des mères", short: "Fête des mères" },
  { id: "anniversaires", label: "Anniversaires", short: "Anniversaires" },
] as const;
export type Interest = typeof interestOptions[number]["id"];
// Libellés de toutes les réponses déjà enregistrées, anciennes comprises, pour l’espace Ena.
export const interestLabels: Record<string, string> = {
  ...Object.fromEntries(interestOptions.map(o => [o.id, o.short])),
  galette: "Galette (ancien sondage)", crepes: "Crêpes (ancien sondage)",
};

export const statuses = {
  pending: "À confirmer",
  confirmed: "Confirmée",
  cancelled: "Annulée",
};

export type Order = {
  reference: string;
  created: number;
  status: keyof typeof statuses;
  kind: "noel" | "traiteur";
  date: string;
  items: { name: string; quantity: number; quote?: boolean }[];
  email?: string;
  notes?: string;
  event?: string;
  delivery: boolean;
  address: string;
  name: string;
  phone: string;
  total: number;
  /** Bûches : envies déclarées après la commande (facultatif, absent des anciennes demandes). */
  interests?: Interest[];
  /** Canal d’arrivée de la visite (depuis le 20 décembre 2026, absent des demandes plus anciennes). */
  channel?: Channel;
  /** Première réponse d’Ena : l’heure où la demande a quitté « À confirmer ». */
  answered?: number;
};
