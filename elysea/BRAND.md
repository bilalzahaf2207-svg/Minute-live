# MAISON ÉLYS — Identité de marque

**Signature :** *BEAUTY DESERVES A PLACE.*
**Secteur :** mobilier beauté, mobilier design, décoration intérieure.
**Positionnement :** maison de design premium à vocation internationale.

## 1. Histoire (texte de référence)

MAISON ÉLYS est née d'une conviction : la beauté ne devrait jamais être séparée du quotidien.

La marque imagine une nouvelle façon de vivre son intérieur, où chaque meuble possède une véritable identité esthétique et une fonction pensée pour améliorer le quotidien. Inspirée par l'élégance française et les codes internationaux du design, MAISON ÉLYS développe des créations qui associent lignes sculpturales, matières raffinées et fonctionnalités intelligentes.

Notre ambition est de faire de chaque espace personnel un lieu singulier.

## 2. Système de logo

Fichiers générés par `node tools/brand.mjs` dans `public/img/brand/`. La police est embarquée dans chaque SVG : le rendu est identique partout (navigateur, e-mail, PDF, impression).

| Fichier | Usage |
|---|---|
| `logo-principal-{dark,light}.svg` | Logo principal empilé : monogramme, mot-symbole, signature |
| `logo-horizontal-{dark,light}.svg` | En-têtes de documents, factures, e-mails |
| `logo-compact-{dark,light}.svg` | Mot-symbole seul (en-tête du site, petits formats) |
| `monogram-{dark,light}.svg` | Monogramme ME |
| `favicon.svg`, `app-icon-512.png`, `apple-touch-icon.png` | Icônes |
| `social-avatar.png` (1080²), `social-og.png` (1200×630), `social-story.png` (1080×1920) | Réseaux sociaux |

**Monogramme ME :**
- le M est formé de deux arches, motif d'architecture intérieure de la maison ;
- le E répond aux jambages du M ;
- un trait de sol relie l'ensemble.

Tracé au trait fin, sans couronne, diamant ni visage.

**Règles d'usage :**
- trait uniquement ;
- zone de protection égale à la largeur d'une arche ;
- taille minimale 16 px (favicon) ;
- version foncée (espresso) sur fonds clairs, version claire (ivoire) sur fonds sombres ou bordeaux ;
- jamais en dégradé, jamais déformé, jamais en couleur hors palette.

**Mot-symbole :** « MAISON ÉLYS » en capitales Cormorant Garamond 500, approche 0,3 em. L'accent du É est toujours conservé.

## 3. Palette officielle

| Couleur | Hex | Rôle |
|---|---|---|
| Ivory | `#EAE2D9` | Couleur dominante des fonds, grandes zones de respiration |
| Sand | `#B7A394` | Surfaces secondaires, sections, transitions |
| Mocha | `#60483D` | Détails, textes secondaires (contraste ≥ 6:1 sur ivoire) |
| Burgundy | `#702D3D` | Couleur signature, avec parcimonie : accents, interactions, survols, focus |
| Espresso | `#29231F` | Textes principaux, navigation, boutons, pied de page |

Dérivés techniques (CSS) : papier `#F3EEE8`, crème `#E2D8CC`.

**À éviter :**
- dégradés colorés ;
- néons ;
- ombres fortes ;
- glassmorphism systématique (réservé au viewer 3D) ;
- couleurs criardes.

## 4. Typographie

- **Titres :** Cormorant Garamond 300–500 (italique pour les accroches), interlignage 0,98–1,1.
- **Textes et interface :** Manrope (variable 200–800), corps 16 px.
- **Sur-titres et boutons :** Manrope 600, capitales, approche 0,14 à 0,26 em.
- Les deux polices sont auto-hébergées (`public/fonts`), sans requête vers un tiers.

## 5. Ton

- Phrases courtes, concrètes, au présent ; vouvoiement en français.
- Préférer le geste à l'adjectif : « le plateau se relève », plutôt que « révolutionnaire ».
- Aucun superlatif invérifiable, aucune urgence artificielle, aucun avis, chiffre ou certification inventés.
- La signature reste en anglais dans toutes les langues : *Beauty deserves a place.*

## 6. Image

- **Studio :** fond infini ivoire commun à tous les modèles, grande source douce, ombre portée naturelle.
- **Atelier (visuel de marque) :** niche en arche d'enduit, lumière rasante ; la pièce est présentée comme une sculpture.
- Toutes les mises en situation actuelles sont des images de synthèse issues du modèle 3D. Elles sont signalées comme telles et seront remplacées par des photographies dès qu'elles existeront.

## 7. Emballage (recommandations graphiques)

Le colisage réel reste à confirmer par le fournisseur. Les recommandations ci-dessous sont graphiques uniquement.

- **Carton :** kraft brut, monogramme ME imprimé en espresso, mot-symbole en capitales espacées.
- **Étiquette de fermeture :** ronde, bordeaux, monogramme ivoire.
- **Carte d'accueil :** papier ivoire non couché ; au recto « Beauty deserves a place. », au verso l'entretien du velours.
