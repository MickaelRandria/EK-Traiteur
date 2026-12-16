export const closingTime = Date.parse("2026-12-22T00:00:00+01:00");
// Une bûche = 8 parts à 5 € : on communique à la part.
export const parts = 8;
export const partPrice = 5;
export const unitPrice = parts * partPrice;
export const deliveryFee = 5;

// Offre de l’appli, dans une même commande : la 2ᵉ bûche à −10 % (36 €),
// les suivantes au prix habituel. Dès 3 bûches, la livraison est offerte.
export const secondPrice = 36;
export const freeDeliveryFrom = 3;

export const countCakes = (counts: number[]) => counts.reduce((a, b) => a + b, 0);
export const deliveryCost = (count: number) => count && count < freeDeliveryFrom ? deliveryFee : 0;

export function price(counts: number[], delivery: boolean) {
  const count = countCakes(counts);
  let total = 0;
  for (let i = 0; i < count; i++) total += i === 1 ? secondPrice : unitPrice;
  return total + (delivery ? deliveryCost(count) : 0);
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
};
