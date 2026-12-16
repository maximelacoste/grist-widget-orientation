# grist-widget-orientation

Widget Grist pour l'affectation des élèves d'ULIS en lycée professionnel : **pré-commission** (évaluation des dossiers) et **commission d'affectation** (candidats par formation), construit avec le [Système de design de l'État (DSFR)](https://www.systeme-de-design.gouv.fr/).

## Fonctionnalités

**Pré-commission** (`index.html`)

- Liste des candidats avec leur statut d'évaluation, recherche et filtre par jury.
- Vœux : pertinence, décision, état, accès aux autres candidats de la même formation.
- Évaluation du binôme (cinq critères de 1 à 5, formation prioritaire).
- Avis du dossier, radars (apprentissages, diplômes, autonomie), stages et mini-stages.
- Lien vers les pièces jointes sur Démarche Numérique.

**Commission d'affectation** (`index.html?page=commission`)

- Établissements (filtres « Sans ULIS », « Privés », « Fossiles ») puis formations, avec le nombre de candidats.
- Candidats triés par pertinence puis rang du vœu ; saisie de la pertinence, de la décision et d'une note.
- Fiche de l'élève choisi (vœux, radar d'évaluation) et ouverture du dossier complet, avec retour à la formation.
- Mode projection : ↑ ↓ pour passer d'un candidat à l'autre, Échap pour sortir.

## Document Grist attendu

| Table | Utilisation |
|---|---|
| `Demarche_131937_demandeurs` | dossiers ; écrit les colonnes `EVAL_*` |
| `Voeux_consolides` | vœux ; écrit `Pertinence_du_voeu2`, `Admis`, `Note` |
| `Stages_consolides`, `Mini_stages_consolides` | lecture |
| `Formations_par_etablissement`, `Commission_d_affectation` | lecture |

Les noms de tables et de colonnes sont regroupés en tête de `src/widget.js`. Les listes de pertinence et de décision y sont recopiées : à modifier si les choix changent dans Grist.

## Installation

1. Publier le dépôt (par exemple avec GitHub Pages).
2. Dans Grist, ajouter un widget **Personnalisé** et saisir l'URL de `index.html` (ajouter `?page=commission` pour une page ouverte sur la commission).
3. Accorder l'**accès complet au document**. Les règles d'accès Grist s'appliquent à l'utilisateur connecté.

Après une modification faite ailleurs dans le document, cliquer sur **Actualiser**.

## Confidentialité et sécurité

- Le dépôt ne contient aucune donnée d'élève.
- Le DSFR et l'API plugin Grist sont hébergés dans `vendor/` : aucun appel à un site tiers.
- La politique de sécurité de contenu interdit tout appel réseau (`connect-src 'none'`).
- L'interface est construite sans `innerHTML` : les textes saisis dans les dossiers ne sont pas interprétés.

## Licence

Code du widget sous licence MIT (voir [LICENSE](LICENSE)). Les composants de `vendor/` gardent leur propre licence : voir `vendor/dsfr/LICENSE.md` pour le DSFR ; l'API plugin provient de [Grist](https://github.com/gristlabs). La police Marianne et le DSFR sont réservés aux sites et services de l'État.
