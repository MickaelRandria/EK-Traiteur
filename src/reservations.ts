export const closingTime = Date.parse("2026-12-22T00:00:00+01:00");
export const unitPrice = 40;
export const deliveryFee = 5;

export function price(counts: number[], delivery: boolean) {
  const count = counts.reduce((a, b) => a + b, 0);
  return count * unitPrice + (delivery && count ? deliveryFee : 0);
}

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
