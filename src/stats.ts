// Compteurs maison, lus dans l’espace Ena (onglet « Données »).
// Ni cookie ni identifiant : le site envoie seulement le nom d’un moment clé, le serveur additionne par jour.
export const statEvents = {
  qr: "Scans du QR code du flyer",
  insta: "Arrivées depuis Instagram (/insta)",
  wa: "Arrivées depuis WhatsApp (/wa)",
  carte: "Carte de Noël ouverte directement",
  accueil: "Visites de l’accueil",
  formulaire: "Formulaires de réservation ouverts",
  demande: "Demandes de bûches envoyées",
} as const;
export type StatEvent = keyof typeof statEvents;
export type Stats = { since: string; days: Record<string, Partial<Record<StatEvent, number>>> };

// Adresse d’arrivée → canal. /qr, /insta et /wa affichent la carte de Noël.
export function arrivalOf(pathname: string): StatEvent | undefined {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/") return "accueil";
  if (path === "/noel.html" || path === "/noel") return "carte";
  if (path === "/qr" || path === "/insta" || path === "/wa") return path.slice(1) as StatEvent;
  return undefined;
}

// Jour à Bordeaux, au format 2026-12-16.
export const dayOf = (time: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(time);
