# grist-widget-orientation

Widget Grist DSFR pour l'affectation en ULIS lycée professionnel : pré-commission et commission d'affectation.

- À lier à la table `Demarche_131937_demandeurs`, accès complet au document.
- `index.html` ouvre la pré-commission ; `index.html?page=commission` ouvre la commission.
- Commission : mode Projection (↑ ↓ entre candidats, Échap pour sortir).
- `vendor/` : DSFR et API plugin Grist hébergés dans le dépôt, aucun appel à un site tiers (CSP).
