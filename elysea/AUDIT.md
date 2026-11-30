# ELYSÉA — Audit et feuille de route

Audit réalisé sur la version `8201b17` (identique à https://elysea.onrender.com),
par exploration automatisée (Playwright : 20 pages FR/EN, tous les liens et ancres,
iPhone 13, Pixel 7, iPad portrait/paysage, ordinateur, 4G lente simulée) et relecture
du code source.

## 1. Constats

### Points forts (conservés)
- Aucun lien ni ancre cassés, aucune erreur JavaScript ou serveur, 1 `h1` par page.
- SEO technique solide : rendu serveur, canonical, hreflang FR/EN, Open Graph,
  JSON-LD Product / BreadcrumbList / FAQPage / Organization, sitemap, robots.
- Aucun débordement horizontal sur smartphone, tablette et ordinateur. CLS = 0.
- Paiement : montants recalculés côté serveur, webhook Stripe signé, idempotence.
- Modèle 3D conforme à la fiche fabricant, contrôle géométrique automatisé.

### Problèmes relevés

| Prio | Constat | Statut |
|---|---|---|
| P0 | « Transactions chiffrées via Stripe » affiché alors que Stripe n'est pas actif (idem FAQ paiement) | ✅ Corrigé : affiché seulement si Stripe est actif |
| P0 | Mode démo public : des commandes simulées décrémentaient le stock réel et pouvaient envoyer des e-mails réels | ✅ Corrigé : stock intact, e-mails journalisés uniquement, exclues du chiffre d'affaires |
| P0 | Accusé de réception du contact recopiant le message vers une adresse libre (relais de spam possible) | ✅ Corrigé : accusé sans recopie |
| P0 | Limitation de débit contournable (`X-Forwarded-For` forgé) et compteurs jamais purgés | ✅ Corrigé : IP du proxy de confiance, purge périodique |
| P0 | Boutons à icône du viewer 3D sans nom accessible sur mobile | ✅ Corrigé : `aria-label` sur chaque commande |
| P0 | Fiche produit mobile : 23 images de galerie (tous coloris) chargées d'emblée (~1 Mo) | ✅ Corrigé : chargement à la demande, 326 Ko |
| P1 | Pas d'en-tête HSTS | ✅ Ajouté en production |
| P1 | Zones tactiles < 44 px (liens fléchés, logo) ; commandes 3D masquées en défilement horizontal sur mobile | ✅ Corrigé : cibles ≥ 44 px, commandes sur deux lignes |
| P1 | Aucune entrée « Coloris » dans le menu ni page dédiée | ✅ Page `/fr/coloris` · `/en/colours` (filtres Unis / Rayures / Motif, prix, stock, lien direct) |
| P1 | Pas de parcours visuel « fermée → ouverture → rangement → assise » sur l'accueil | ✅ Séquence cinématique au défilement (48 images rendues depuis le modèle 3D, version mobile allégée, variante fixe en mouvement réduit) |
| P1 | Menu à 6 entrées sur deux lignes à 1440 px | ✅ Une ligne ; menu compact sous 1240 px |
| P1 | Vignette crème blanc sur fond beige, incohérente avec les photos des autres coloris | ✅ Rendu dédié sur fond blanc |
| P1 | Open Graph sans texte alternatif ni image Twitter ; sitemap sans images ni date | ✅ Ajoutés ; pages légales vides exclues du sitemap |
| P1 | JSON-LD produit sans cotes du pouf ni emprise | ✅ `additionalProperty` |
| P2 | Pages légales : meta description réduite au titre | ✅ Descriptions dédiées |
| P2 | 3D de la page Conception chargée sur tous les appareils | ✅ Désactivée en économie de données ou mémoire < 4 Go (images fixes) |

### À fournir par l'exploitant (rien n'a été inventé)
| Élément | État |
|---|---|
| Prix (590 €) et frais de livraison (49 € / 89 €) | Valeurs d'exemple à confirmer (admin) |
| Conditions de livraison, retours, garantie | Vides : la FAQ affiche un message d'attente |
| Mentions légales, CGV, confidentialité (RGPD) | Vides : pages en `noindex`, obligatoires avant ouverture |
| Clés Stripe et Resend | Non configurées : paiement en démonstration, e-mails journalisés |
| Avis clients | Aucun : la section n'apparaît qu'avec des avis réels publiés |
| Colisage de la version Ø 63 × 77 cm | À obtenir du fournisseur |
| Disque persistant (offre Render payante) | Sur l'offre gratuite, commandes et réglages sont perdus au redémarrage |
| Mot de passe d'administration | Communiqué en clair pendant la mise en place : **à changer** (`ADMIN_PASSWORD` sur Render) |

## 1 bis. Transformation de la direction artistique

| Constat | Réalisation |
|---|---|
| Rendus « image de synthèse » : ombres dures, lumière plate, aucune profondeur de champ | Moteur de rendu par **accumulation** (`tools/shots.js`) : 24 à 32 passes décalées et moyennées → anticrénelage parfait, ombres douces de source étendue, profondeur de champ optique, vignettage et grain fin |
| Sol du studio invisible (faces orientées vers le bas) : aucun ombrage au sol | Cyclo corrigé et adouci (grande gorge) ; éclairage « photo » dédié aux rendus fixes (clé latérale, débouchage réduit, ombre portée naturelle) |
| Hero : chambre en image de synthèse, aucun prix au premier écran | Scène **atelier** : niche en arche d'enduit, sol de pierre, lumière rasante d'une fenêtre à petits bois ; meuble fermé présenté comme une sculpture. Mise en page « galerie » (texte encre sur l'enduit), prix 590 € et contenu de l'offre visibles d'emblée |
| Aucune marque graphique | **Monogramme** tiré de la vue de dessus du meuble (tambour ouvert, pouf, miroir) : en-tête, pied de page, favicon, logo. Charte dans `BRAND.md` |
| Accueil uniforme | Manifeste éditorial (faits vérifiés uniquement), chapitres numérotés 01 → 06, section « noir doux » pour les matières |
| Fiche produit : composition de l'offre peu lisible | Bloc « Une seule pièce, trois usages » : coiffeuse avec rangement, miroir intégré, pouf intégré |

Bibliothèques GSAP et React Three Fiber **non ajoutées** : le site est rendu côté serveur en JavaScript natif ; les animations existantes (séquence, viewer, apparitions) sont déjà fluides et ces dépendances alourdiraient le chargement sans gain visible.

## 1 ter. Expérience 3D — audit et refonte du showroom

### Audit de l'existant
| Point | Constat | Décision |
|---|---|---|
| Modèle | Fidèle à la fiche (Ø 63, H 77, pouf 46, assise 45, emprise < 0,5 m²), cotes non communiquées marquées « est. » dans le code, contrôle `checkGeometry()` | **Conservé**, découpé en composants séparables |
| Mécanique | Miroir sur charnière arrière + vérin, pouf coulissant, sans interpénétration | Conservée ; séquencement caméra → plateau, fin de course amortie |
| Vue éclatée | 3 blocs seulement (tambour, plateau, pouf) | **Refaite** : 9 composants (plateau, miroir, charnières, vérin, cerclage, compartiment, structure, assise, dossier), écartement progressif, annotations |
| Interface | 12 boutons simultanés, aucune configuration prédéfinie | **Refaite** : 5 configurations, barre 360° · Miroir · Tabouret · Vue éclatée · Cotes · Matières · Reset, commandes contextuelles |
| Cotes / vues | Face, côté, dessus ; cotes affichées d'un bloc | 6 vues (face, arrière, côté, dessus, trois-quarts, ouverte) ; cotes confirmées uniquement, apparition successive ; la cote 73 cm n'est jamais tracée |
| Finitions | Changement via le formulaire d'achat seulement | Panneau « Matières » : 13 finitions sur le modèle (textures à motif réel : rayures, léopard, velours), synchronisées avec prix/stock ; gros plans velours et bois |
| Caméra | Pas de recentrage, inertie qui déviait les transitions | Double-clic / double-tap pour recentrer, trajectoires en arc, inertie annulée pendant les vols |
| Mobile | 3D lancée par un bouton, commandes serrées | Toute commande lance la 3D, libellés courts, cibles ≥ 34 px, aide tactile dédiée |
| Performance | Résolution fixe | Qualité adaptative (résolution ajustée à la cadence mesurée), ombres douces VSM, rendu à la demande (0 image calculée au repos), libération GPU en quittant la page |
| Repli | Message si WebGL absent | Conservé et testé (image fixe + message) |

**Choix techniques :** Three.js natif conservé. React Three Fiber, Drei et GSAP ne sont pas ajoutés : le site n'utilise pas React (rendu serveur), et les interpolations natives suffisent. Le format GLB reste pris en charge : un modèle fabricant déposé dans l'admin remplace le modèle procédural.

**Tests automatisés** (`npm run test:e2e`, WebGL logiciel) :
- rotation à la souris et 360° ;
- recentrage au double-clic ;
- ouverture et fermeture du miroir ;
- sortie et rangement du tabouret ;
- 4 configurations combinées ;
- vue éclatée avec contrôle de collision échantillonné pendant toute l'animation et 9 annotations ;
- 4 cotes confirmées, sans la cote 73 cm ;
- 6 vues ;
- 13 finitions (texture distincte appliquée et formulaire synchronisé) ;
- gros plans velours et bois, puis réinitialisation ;
- mobile : démarrage au toucher, double-tap, cibles tactiles, aucun débordement ;
- repli sans WebGL.

## 1 quater. Transformation en MAISON ÉLYS

### Diagnostic (avant intervention)

**Socle conservé et réutilisé :**
- serveur Node natif, rendu côté serveur ;
- stockage JSON (`store.get/set/update`) ;
- i18n FR/EN ;
- catalogue, panier et commande (Stripe Checkout, webhook signé) ;
- e-mails (Resend ou boîte d'envoi) ;
- admin complet : produit, prix, stock, coloris, commandes, textes, FAQ, réglages ;
- showroom 3D ;
- tests.

**Absents :**
- collections, univers et pages de marque ;
- Journal, recherche, newsletter ;
- politique de cookies ;
- page livraison et retours ;
- compte client et favoris.

**Non conforme à la règle « aucun faux paiement » :** le mode de paiement de démonstration était actif en production (`ALLOW_DEMO_PAYMENTS=1`).

### Réalisé

| Domaine | Changement |
|---|---|
| Marque | ELYSÉA devient **MAISON ÉLYS** (maison) et **ÉLYS NEST** (produit). La signature *Beauty deserves a place.* figure partout. Un générateur `tools/brand.mjs` produit 13 SVG et 5 PNG : logo principal, horizontal, compact, monogramme ME (clair et foncé), favicon, icône d'application, réseaux sociaux. Voir `BRAND.md`. |
| Design system | Palette officielle (ivoire, sable, moka, bordeaux, espresso) en variables CSS. Polices Cormorant Garamond et Manrope auto-hébergées. Boutons, sur-titres et focus harmonisés. |
| Navigation | En-tête : Collections, Beauté, Mobilier, Décoration, mot-symbole centré, puis Notre histoire, Journal, recherche, langue et panier. Menu mobile dédié avec recherche, service client et livraison. Pied de page premium : The Élys Letter, 4 colonnes, informations vendeur affichées seulement si elles sont renseignées. |
| Architecture | 5 collections dans `content/collections.json` et 3 univers. Nouvelles pages : notre histoire, Journal (catégories et articles), recherche, livraison et retours, cookies. ÉLYS NEST est à `/fr/elys-nest`, avec une redirection 301 depuis les anciennes adresses (coloris conservé). |
| Catalogue | Grille des finitions réelles (prix TTC, stock), filtres Unis / Rayures / Motif, tri par prix ou par nom. **Aucun faux produit** : une collection vide est « en préparation », non indexée, avec une invitation à la newsletter. |
| Accueil | Hero, collection signature, ÉLYS NEST, séquence mécanique, l'expérience (5 piliers), collections, art de vivre, histoire, The Élys Letter. |
| Newsletter | `/api/newsletter` avec double consentement : e-mail de confirmation, lien de confirmation et de désinscription, pot de miel, limitation de débit. Vue admin « The Élys Letter » avec export CSV des seuls abonnés confirmés ; les jetons ne sont jamais exposés. |
| Commerce | Paiement de démonstration **désactivé en production**. Sans clés Stripe, la commande affiche clairement que le paiement en ligne n'est pas encore activé, et l'API refuse toute commande non payable. Prix affichés TTC. Droits légaux exacts : rétractation de 14 jours (L221-18), garantie de conformité (L217-3), vices cachés (art. 1641 C. civ.). |
| SEO | Titres et descriptions orientés coiffeuse design, avec miroir, gain de place, mobilier beauté. Plan du site enrichi (collections publiées, articles). JSON-LD : CollectionPage, AboutPage, Article, BreadcrumbList. Recherche et pages vides en `noindex`. |

### À valider ou à fournir (rien n'a été inventé)
| Élément | État |
|---|---|
| Raison sociale, adresse, SIREN, TVA, e-mail de contact | Champs vides dans Admin → Paramètres ; affichés automatiquement dès qu'ils sont saisis |
| Mentions légales, CGV, confidentialité | Vides : pages en `noindex` avec message d'attente. **Obligatoires avant la vente** |
| Zones, tarifs et délais de livraison ; politique de retour ; garantie commerciale | Valeurs d'exemple non activées (`shipping.configured = false`) |
| Clés Stripe (paiement réel) et Resend (envoi des e-mails, dont la confirmation newsletter) | Non configurées : paiement indisponible, e-mails conservés dans la boîte d'envoi de l'admin |
| Compte client, favoris | Non développés : la commande se fait sans compte (aucun faux bouton affiché) |
| Mesure d'audience (GA4) | Non activée : aucun traceur. À brancher derrière un bandeau de consentement le jour où un identifiant est fourni |
| Produits des collections Seating, Living, Objects, Signature | À créer dans le catalogue quand ils existeront |
| Articles du Journal | À rédiger : structure prête dans `content/journal.json` |
| Photographies réelles, modèle GLB fabricant | Les visuels actuels sont des images de synthèse signalées comme telles |

## 2. Feuille de route restante (non bloquante)

- **P1 — Photos réelles** en intérieur (les mises en situation sont des images de synthèse, signalées comme telles).
- **P1 — Modèle GLB du fabricant** : remplacerait les cotes estimées (bandeau, dossier, assise).
- **P2 — Base de données** (PostgreSQL) à la place des fichiers JSON si le volume de commandes augmente ; l'interface `store.get/set/update` est prévue pour cela.
- **P2 — Avis clients vérifiés** (après les premières ventes), avec données structurées `Review` uniquement alors.

## 3. Retour arrière

Chaque étape est un commit distinct sur `claude/inspiring-ritchie-awtvaf`. Render
redéploie automatiquement le dernier commit ; un retour arrière se fait depuis le
tableau de bord Render (« Rollback ») ou par `git revert`.
