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

// Canaux d’arrivée, qui s’excluent : chaque visite en a un seul.
export const channels = ["insta", "qr", "accueil", "carte", "wa"] as const;
export type Channel = typeof channels[number];
export const channelLabels: Record<Channel, string> = {
  insta: "Instagram", qr: "QR code du flyer", accueil: "Page d’accueil", carte: "Carte en direct", wa: "WhatsApp",
};
// Jour où le site a commencé à reconnaître Instagram quel que soit le lien,
// et à noter la provenance de chaque demande. Avant, la story menait à la carte : comptée « Carte en direct ».
export const channelsFrom = "2026-12-20";

// Adresse d’arrivée → canal. /qr, /insta et /wa affichent la carte de Noël.
// Le navigateur intégré d’Instagram (story, bio, message) se présente avec le mot « Instagram » :
// la visite compte pour Instagram même avec le lien de la carte ou de l’accueil.
// Le QR code et /wa restent sûrs : leur adresse n’est publiée qu’à cet endroit.
export function arrivalOf(pathname: string, userAgent = "", referrer = ""): Channel | undefined {
  const path = pathname.replace(/\/+$/, "") || "/";
  const known = path === "/" ? "accueil" : path === "/noel.html" || path === "/noel" ? "carte"
    : path === "/qr" || path === "/insta" || path === "/wa" ? path.slice(1) as Channel : undefined;
  if (!known || known === "qr" || known === "wa") return known;
  let from = "";
  try { from = referrer ? new URL(referrer).hostname : ""; } catch { /* adresse illisible */ }
  return /\bInstagram\b/i.test(userAgent) || /(^|\.)instagram\.com$/i.test(from) ? "insta" : known;
}

// Jour à Bordeaux, au format 2026-12-16.
export const dayOf = (time: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(time);
