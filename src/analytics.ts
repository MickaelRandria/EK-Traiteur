import { inject, pageview } from "@vercel/analytics";
import { arrivalOf, channels, type Channel, type DepartureReason, type StatEvent } from "./stats";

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
// Une visite = un onglet ouvert : recharger la page ou passer de l’accueil à la carte ne recompte pas.
// sessionStorage s’efface à la fermeture de l’onglet ; ce n’est ni un cookie ni un identifiant.
function once(key: string) {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
  } catch { /* stockage bloqué : on compte quand même */ }
  return true;
}
function remembered(): Channel | undefined {
  try {
    const saved = sessionStorage.getItem("ek-canal");
    return channels.find(c => c === saved);
  } catch { return undefined; }
}
let channel = remembered();
if (live && !channel) {
  channel = arrivalOf(location.pathname, navigator.userAgent, document.referrer);
  if (channel) {
    try { sessionStorage.setItem("ek-canal", channel); } catch { /* stockage bloqué */ }
    count(channel);
  }
}
// Canal de la visite, envoyé avec la demande pour savoir d’où viennent les commandes.
export const arrivalChannel = () => channel;

// L'offre gratuite ne compte que des pages vues : chaque étape du parcours en devient une.
export function step(path: string) {
  if (!live) return;
  pageview({ path, route: path });
  if (path === "/noel/formulaire" && once("ek-formulaire")) count("formulaire");
  if (path === "/noel/demande-envoyee") count("demande");
  if (path === "/noel/depart") count("depart");
}
export const cakeSlugs = ["intense", "douceur", "ispahan"];
