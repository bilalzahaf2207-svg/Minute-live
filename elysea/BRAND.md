# ELYSÉA — Identité de marque

Ce guide fixe les règles d'identité de la Smart Vanity Collection. Il s'applique au site, aux rendus, aux réseaux sociaux et à l'emballage.

## 1. Positionnement

Une seule pièce de mobilier : **fermée, c'est une sculpture de velours ; ouverte, c'est une coiffeuse complète** (miroir, rangement, assise).

La marque parle le langage d'une maison de design, pas celui d'un catalogue. Elle est sobre, précise et sensorielle.

**Règle absolue :** aucune caractéristique, certification, garantie ou témoignage qui ne soit vérifié. Les cotes affichées sont celles de la fiche fabricant (Ø 63 cm, H 77 cm, pouf 46 cm, assise 45 cm). La cote de 73 cm n'est jamais attribuée à une fonction.

## 2. Monogramme

Le monogramme reproduit **la vue de dessus du meuble** :
- l'anneau ouvert est le tambour, avec son ouverture frontale ;
- l'arc décalé vers l'avant est le dossier du pouf qui coulisse ;
- le cercle central est le miroir rond.

| Fichier | Usage |
|---|---|
| `public/img/monogram.svg` | Monogramme seul (trait encre, fond transparent) |
| `public/img/logo.svg` | Monogramme + mot-symbole « ELYSÉA » |
| `public/img/favicon.svg` | Icône d'application (monogramme crème sur fond encre) |

**Règles d'usage :**
- trait uniquement, jamais rempli ;
- épaisseur ≈ 1/32 du diamètre ;
- zone de protection égale au rayon du cercle central ;
- taille minimale 16 px (favicon) ;
- couleurs autorisées : encre `#1c1612` sur clair, crème `#efe7dc` sur sombre ;
- jamais en dégradé, jamais déformé.

**Mot-symbole :** « ELYSÉA » en capitales Cormorant 300–500, approche large (0,22 à 0,34 em). L'accent aigu est toujours conservé.

## 3. Palette

| Jeton | Hex | Rôle |
|---|---|---|
| `--paper` | `#fbf8f4` | Blanc cassé, fonds de cartes |
| `--ivory` | `#f7f3ed` | Fond principal |
| `--cream` | `#efe7dc` | Champagne clair, surfaces secondaires |
| `--sand` | `#d6c4aa` | Beige champagne, sélections |
| `--taupe` | `#a39385` | Taupe, filets et pictogrammes discrets |
| `--coffee` | `#5e4232` | Brun profond, accents, focus |
| `--ink` | `#1c1612` | Noir doux, texte et boutons |
| section sombre | `#1d1814` | Fonds « noir doux » (alternance de rythme) |

**Proportions conseillées :** 70 % de clairs (ivoire, papier), 20 % de neutres (champagne, taupe), 10 % de sombres (brun, noir doux). Aucune couleur saturée : les coloris du velours sont la seule couleur du site.

## 4. Typographie

- **Titres :** Cormorant Garamond 300–400 (italique pour les accroches), interlignage serré (0,98–1,1).
- **Texte et interface :** Inter (variable), corps 16 px, interlignage 1,6–1,8.
- **Sur-titres :** Inter 500, capitales, approche 0,24 em, 0,72 rem. Sur l'accueil, ils sont numérotés par chapitre (01, 02…).
- Les deux fontes sont auto-hébergées (`public/fonts`) : aucune requête vers un tiers.

## 5. Ton

- Phrases courtes, concrètes, au présent.
- Préférer le geste à l'adjectif : « le miroir se relève » plutôt que « miroir révolutionnaire ».
- Pas de superlatifs non démontrables (« le meilleur », « unique au monde »), pas d'urgence artificielle.
- Vouvoiement en français.
- Signature : *L'élégance rencontre l'intelligence de l'espace.* / *Where elegance meets intelligent space.*

## 6. Image

- **Studio :** fond infini crème, grande source douce latérale, ombre portée naturelle, légère profondeur de champ, vignettage discret.
- **Atelier (visuel de marque) :** niche en arche d'enduit, sol en pierre claire, lumière rasante d'une fenêtre à petits bois. Le meuble est présenté fermé, comme une sculpture.
- **Proportions :** jamais déformées. Les rendus proviennent du modèle 3D contrôlé par `checkGeometry()`.
- **Mention :** toutes les mises en situation actuelles sont des images de synthèse et sont signalées comme telles dans les textes alternatifs. Elles seront remplacées par des photographies réelles dès qu'elles existeront.

Pour régénérer les images :
```
node tools/render-images.mjs        # rendu par accumulation : 24 à 32 passes par image
node tools/render-sequence.mjs      # séquence de défilement (48 images)
RENDER_PREVIEW=1 RENDER_OUT=/tmp/x node tools/render-images.mjs hero   # aperçu rapide
```

## 7. Éléments d'emballage (recommandations)

Le colisage de la version Ø 63 × 77 cm reste à confirmer par le fournisseur. Les éléments ci-dessous sont des recommandations graphiques, pas une description du colis actuel.

- **Carton :** kraft brut, monogramme imprimé une couleur (encre `#1c1612`) au centre du grand côté. Mention « ELYSÉA — Smart Vanity Collection » en capitales espacées.
- **Étiquette de fermeture :** ronde (rappel du meuble), crème `#efe7dc`, monogramme encre.
- **Notice et carte d'accueil :** papier non couché ivoire, titres Cormorant, texte Inter. Au recto, la signature ; au verso, les consignes d'entretien du velours.
- **Housse de protection :** coton écru, monogramme brodé ton sur ton (seulement si le fournisseur la propose).
