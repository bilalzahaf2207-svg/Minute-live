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

## 2. Feuille de route restante (non bloquante)

- **P1 — Photos réelles** en intérieur (les mises en situation sont des images de synthèse, signalées comme telles).
- **P1 — Modèle GLB du fabricant** : remplacerait les cotes estimées (bandeau, dossier, assise).
- **P2 — Base de données** (PostgreSQL) à la place des fichiers JSON si le volume de commandes augmente ; l'interface `store.get/set/update` est prévue pour cela.
- **P2 — Avis clients vérifiés** (après les premières ventes), avec données structurées `Review` uniquement alors.

## 3. Retour arrière

Chaque étape est un commit distinct sur `claude/inspiring-ritchie-awtvaf`. Render
redéploie automatiquement le dernier commit ; un retour arrière se fait depuis le
tableau de bord Render (« Rollback ») ou par `git revert`.
