import { inject, pageview } from "@vercel/analytics";
import { arrivalOf, type DepartureReason, type StatEvent } from "./stats";

// Vercel Web Analytics : sans cookie ni donnée personnelle, seulement sur le site en ligne
// (ni les préversions, ni les tests locaux). La page des demandes n'est pas mesurée.
const live = typeof location !== "undefined" && location.hostname === "ek-traiteur.vercel.app";
if (live) inject({ mode: "production" });

// Compteurs maison pour l’onglet « Données » de l’espace Ena : seulement le nom du moment clé.
export function count(event: StatEvent) {
  if (!live) return;
  fetch("/api/stats", {
    method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event }),
  }).catch(() => { /* hors ligne : tant pis pour ce compteur */ });
}
// Réponse à la pop-in de départ, lue dans l’onglet « Données » : la raison et un mot facultatif.
export function departure(reason: DepartureReason, note: string) {
  if (!live) return;
  fetch("/api/stats", {
    method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ departure: { reason, note } }),
  }).catch(() => { /* hors ligne : la réponse est perdue */ });
}
const arrival = live ? arrivalOf(location.pathname) : undefined;
if (arrival) count(arrival);

// L'offre gratuite ne compte que des pages vues : chaque étape du parcours en devient une.
export function step(path: string) {
  if (!live) return;
  pageview({ path, route: path });
  if (path === "/noel/formulaire") count("formulaire");
  if (path === "/noel/demande-envoyee") count("demande");
  if (path === "/noel/depart") count("depart");
}
export const cakeSlugs = ["intense", "douceur", "ispahan"];
