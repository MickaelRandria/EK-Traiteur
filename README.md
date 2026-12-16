# Ena's Kitchen — EK Traiteur

Application (PWA) de prise de commande de pièces cocktail pour Ena's Kitchen, traiteur à Bordeaux.

## Lancer en local

Prérequis : Node.js

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # build de production dans dist/
npm run lint    # vérification TypeScript
```

## Fonctionnement des commandes

### Bûches de Noël 2026

Pendant l’ouverture des commandes, l’accueil présente les trois bûches. Le bouton principal, la recherche, le menu, le panier vide et la fiche contact ouvrent `/noel.html`. Le catalogue traiteur reste accessible sous le visuel de Noël et un raccourci permet de revenir à la carte des bûches. À la clôture définie dans `src/reservations.ts`, l’accueil traiteur reprend sa place. La sélection traiteur reste disponible après consultation de la carte de Noël.

Pour vérifier les deux périodes et les raccourcis sur cinq tailles d’écran, lancer `npm run verify:campaign` avec le serveur de prévisualisation actif. Le test utilise des dates simulées et ne passe aucune commande.

La page utilise les deux JPEG originaux dans `src/noel/assets`. Les fichiers de la V3 intégrée sont dans `src/noel`. Vite compile cette page séparément pour réserver le chargement du module 3D à la collection de Noël. Le service worker met les deux pages en cache.

Après compilation, lancer `npm run preview -- --host 127.0.0.1 --port 3002`, puis `npm run verify:noel` dans un second terminal. La vérification couvre les deux entrées, la manipulation d’une couche, le retour avec panier conservé et l’ouverture du formulaire hors ligne. Elle ne transmet aucun message.

### Envoi et gestion des réservations

Les deux formulaires envoient directement les demandes à `/api/reservations`. Une connexion est nécessaire pour les enregistrer. Le serveur vérifie les renseignements et recalcule les prix. Le panier est vidé seulement après réception d’une référence. Le retrait et la livraison de Noël concernent le 24 décembre 2026. Les commandes ferment le 22 décembre à 0 h, heure de Paris.

Ouvrir `/ena.html` et entrer le code privé. La liste s’actualise seule chaque minute quand la page est visible, et au retour sur la page ; les nouvelles demandes sont signalées. Les demandes à confirmer passent en premier. Le bandeau indique « X sur 15 bûches acceptées · Y restantes sur le site · Z en attente de réponse ». Les filtres séparent Noël et le traiteur. Le décompte des bûches tient compte des demandes confirmées. Contacter le client avant de changer l’état. Le site ne prélève aucun paiement et n’envoie aucune notification. Le bouton de suppression efface la demande et les coordonnées après confirmation. Supprimer les données qui ne sont plus utiles et se déconnecter après usage.

La fonction Vercel utilise un store Blob privé connecté par `BLOB_READ_WRITE_TOKEN` et un petit registre JSON avec écritures conditionnelles. Le code est généré aléatoirement (18 octets encodés en base64url). Seule son empreinte SHA-256 hexadécimale est à configurer dans `ENA_ADMIN_SHA256` en production. Pour changer le code, remplacer cette empreinte et redéployer. Garder les secrets hors du dépôt et des variables VITE_.

#### Offre bûches et protection des commandes

On communique à la part : 5 € la part, bûche de 8 parts (40 €). Toutes les bûches sont au même prix, sans remise. Dès 3 bûches dans une même commande, la livraison (5 €) est offerte. Ces prix se règlent dans `src/reservations.ts` (`partPrice`, `freeDeliveryFrom`, `deliveryFee`). Les demandes envoyées avant le retrait du −10 % (17 décembre 2026) gardent le total enregistré à l’époque : le serveur ne recalcule jamais un total existant.

Le stock du 24 décembre est de 15 bûches (`maxCakes`), tous parfums et tous clients confondus. Seules les demandes acceptées par Ena (« Confirmée ») comptent : quand Ena accepte une demande dans l’espace Ena, le compteur du site descend aussitôt ; une annulation le fait remonter. Rien n’est bloqué à 15 : le formulaire reste ouvert, indique que la demande est « sous réserve d’acceptation par Ena » (au-delà des bûches restantes, ou quand les 15 sont acceptées) et Ena décide. `GET /api/reservations?remaining` renvoie seulement `{ remaining }`, sans code. Le site affiche « Plus que X bûches » dès le début (de 15 à 1) et relit le compteur quand on revient sur la page. Le 24 décembre est fermé aux commandes traiteur (`closedCateringDates`). Retrait à Bordeaux Centre, horaire communiqué par message ; livraison dans Bordeaux Métropole.

Le navigateur n’envoie que les quantités : le serveur recalcule toujours le total. Les numéros sont enregistrés sous une seule forme (+33612345678), pour que 06 12…, +33 6 12… et 0033 6 12… soient reconnus comme le même client. Dans l’espace Ena, les autres demandes du même numéro sont signalées.

Après une demande de bûches, l’écran « Demande reçue » propose un petit sondage facultatif : « Et la prochaine fois ? Pour quelle occasion aimeriez-vous retrouver Ena’s Kitchen ? » (Saint-Valentin, Pâques, Fête des mères, Anniversaires ; plusieurs choix possibles, chaque carte illustrée d’un dessin dans l’esprit des croquis : `src/noel/assets/occasion-*.png`). Rien n’est ajouté à la commande, rien n’est à payer. Le serveur n’accepte la réponse qu’avec la référence et le `requestId` de la demande qui vient d’être envoyée, et seulement les valeurs de `interestOptions` (champ `interests`). L’espace Ena affiche « Avis pour la suite : … » sur chaque demande et le total « Sondage · prochaine occasion » ; les anciennes réponses galette/crêpes y apparaissent avec la mention « ancien sondage ».

Un client ne peut ni modifier ni supprimer une demande : seul l’espace Ena le peut, avec le code. Le serveur accepte au plus 3 demandes par numéro en 10 minutes, 6 par connexion en une heure et 60 au total en 10 minutes. La connexion est retenue sous forme d’empreinte salée, jamais l’adresse IP en clair, et n’apparaît pas dans l’espace Ena.

Après compilation, `npm run verify:reservations` teste les deux parcours avec le serveur de prévisualisation local sur le port 3002 et des données en mémoire. La prévisualisation Vite seule ne sert pas la fonction Vercel.

## Mesure d’audience

Vercel Web Analytics (offre gratuite : pages vues seulement, sans cookie ni donnée personnelle, 50 000 événements par mois, historique d’un mois). Le script n’est chargé que sur https://ek-traiteur.vercel.app, ni sur les préversions ni en local ; `ena.html` n’est pas mesurée. Réglages dans `src/analytics.ts`.

- **Onglet « Données » (espace Ena)** : le site envoie à `/api/stats` le seul nom d’un moment clé (arrivée par `/qr`, `/insta`, `/wa`, la carte ou l’accueil ; formulaire ouvert ; demande envoyée), uniquement sur ek-traiteur.vercel.app. Le serveur additionne par jour dans `reservations/statistiques.json` (privé, à côté du registre). Ni cookie ni identifiant : un même visiteur est compté à chaque visite. La lecture demande le code d’accès. Les événements autorisés sont dans `src/stats.ts`.
- **Contact** : pas de téléphone ni de WhatsApp sur le site. Les messages passent par Instagram : `instagramDM` (`https://ig.me/m/enaskitchen._`, dans `src/reservations.ts`) ouvre directement la conversation. Le lien figure dans la fiche « Nous contacter », dans la barre de la carte de Noël (icône Instagram), sous le formulaire (« Commander sur Instagram ») et sur l’écran « Demande reçue ».
- **Canaux** : `/qr` (QR code du flyer V6), `/insta` (Instagram), `/wa` (WhatsApp) affichent la carte de Noël (`vercel.json`, et `src/sw.ts` pour l’app installée). Chaque adresse a son compteur dans l’onglet Analytics de Vercel.
- **Parcours** (l’offre gratuite n’a pas d’événements personnalisés, chaque étape est comptée comme une page) : `/noel/buche/intense`, `/noel/buche/douceur`, `/noel/buche/ispahan`, `/noel/formulaire`, `/noel/demande-envoyee`.
- Le nombre réel de demandes reste celui de l’espace Ena.

## Où modifier quoi

- **Catalogue, prix, photos** : `src/data/menuData.ts` (photos dans `public/products/`).
  Une création avec `priceDisplay: 'Sur devis'` n'a ni prix ni minimum de 20 pièces.
- **Délai minimum avant l'événement, minimum de pièces** : constantes en haut de `src/utils/order.ts`.
- **Filtres de régime** : `DIET_FILTERS` dans `src/data/menuData.ts`. Un filtre (ou une catégorie) n'est affiché
  que si au moins une création y correspond.

Le panier, les favoris et la composition de la réception sont mémorisés sur l’appareil. Les coordonnées saisies dans le formulaire restent en mémoire pendant la saisie et le formulaire se vide après enregistrement de la demande.

## Direction artistique — Atelier culinaire

L’accueil, la collection et les fiches utilisent les produits transparents sur des fonds ivoire,
sauge et abricot. Les photos originales restent visibles dans les fiches et la présentation des plateaux.
Les titres courts et les phrases de présentation se modifient dans `src/data/productPresentation.ts` ;
les noms complets, recettes, allergènes et prix restent dans le catalogue.

Les fiches inclinent uniquement le produit pendant l’interaction. Les préférences de réduction
des mouvements sont respectées et les panneaux gardent le focus clavier.

## Vérification visuelle et parcours

Avec le serveur local lancé sur le port 3001 :

```bash
npm run dev -- --port 3001
npm run verify:atelier
```

Le script vérifie le parcours de réception sur quatre tailles d’écran, puis les catégories,
favoris et filtres. Les captures sont dans `output/atelier/`. Le test intercepte la demande avant l’envoi.

Pour vérifier le fonctionnement hors ligne après compilation :

```bash
npm run build
npm run preview -- --host 127.0.0.1 --port 3002
npm run verify:pwa
```

Les scripts utilisent Chrome installé sur Windows ou le navigateur Chromium de Playwright
(`npx playwright install chromium`). `ATELIER_BROWSER` permet d’indiquer un autre exécutable,
et `ATELIER_URL` une autre URL locale. Le worker PWA est dans `src/sw.ts` ; Vite le compile
directement, ce qui évite le problème d’apostrophe dans le chemin du projet.
