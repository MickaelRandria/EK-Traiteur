import { inject, pageview } from "@vercel/analytics";

// Vercel Web Analytics : sans cookie ni donnée personnelle, seulement sur le site en ligne
// (ni les préversions, ni les tests locaux). La page des demandes n'est pas mesurée.
const live = typeof location !== "undefined" && location.hostname === "ek-traiteur.vercel.app";
if (live) inject({ mode: "production" });

// L'offre gratuite ne compte que des pages vues : chaque étape du parcours en devient une.
export function step(path: string) {
  if (live) pageview({ path, route: path });
}
export const cakeSlugs = ["intense", "douceur", "ispahan"];
