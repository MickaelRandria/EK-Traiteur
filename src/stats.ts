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
  depart: "Pop-ins de départ affichées",
} as const;
export type StatEvent = keyof typeof statEvents;

// Pop-in de départ : ce qui a retenu un visiteur qui ferme le formulaire sans réserver.
// Anonyme : seulement la raison, un mot facultatif et l’heure.
export const departureReasons = {
  prix: "Le prix",
  parfums: "Les parfums",
  date: "La date, le retrait",
  plustard: "Je reviendrai",
  instagram: "Plutôt Instagram",
  autre: "Autre chose",
} as const;
export type DepartureReason = keyof typeof departureReasons;
export type Departure = { at: number; reason: DepartureReason; note?: string };
export const departureNoteMax = 300;
export const departuresKept = 500;

export type Stats = {
  since: string;
  days: Record<string, Partial<Record<StatEvent, number>>>;
  departures?: Departure[];
};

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
