/* Affectation ULIS LP (DN 131937) : vues pré-commission et commission d'affectation.
   Lecture et écriture par docApi (accès complet) ; les règles d'accès Grist s'appliquent à l'utilisateur. */
const T = { dem: "Demarche_131937_demandeurs", voeux: "Voeux_consolides", stages: "Stages_consolides",
  mini: "Mini_stages_consolides", form: "Formations_par_etablissement", etab: "Commission_d_affectation" };
const PERTINENCE = ["Très Favorable", "Favorable", "Réservé", "Défavorable"];
const DECISIONS = ["Admis", "Réservé", "Refusé", "Autre (voir note ci-après)"];
const EVALS = [
  ["EVAL_competences", "Compétences"],
  ["EVAL_automonomie_et_capacites_organisationnelles", "Autonomie et capacités organisationnelles"],
  ["EVAL_pertinence_des_choix_d_orientation", "Pertinence des choix d'orientation"],
  ["EVAL_motivation_et_implication_de_l_eleve_et_de_sa_famille", "Motivation de l'élève et de sa famille"],
  ["EVAL_convergence_des_v_ux_multiples", "Convergence des vœux multiples"]];
const AVIS = [
  ["Motivation_de_l_eleve_et_de_sa_famille", "Motivation de l'élève et de sa famille"],
  ["Avis_famille_internat", "Famille : internat"], ["Avis_famille_apprentissage", "Famille : apprentissage"],
  ["avis_de_l_enseignant_accompagnateur_du_projet_de_l_eleve", "Enseignant accompagnateur du projet"],
  ["avis_du_chef_d_etablissement_prenant_appui_sur_la_decision_du_conseil_de_classe", "Chef d'établissement"],
  ["avis_du_medecin_de_l_education_nationale_si_besoin_et_dans_la_mesure_du_possible", "Médecin de l'Éducation nationale"],
  ["avis_des_partenaires_de_soin_esms_sessad_etc_nom_et_fonction", "Partenaires de soin"],
  ["les_missions_de_l_aesh", "Missions de l'AESH"], ["diplomes_formations", "Diplômes et certifications"],
  ["commentaires", "Commentaires"], ["autres", "Autres"]];
const RADARS = [
  { titre: "Apprentissages", max: 4, axes: [["temps_de_scolarisation_hebdomadaire", "Temps scol./sem."], ["assiduite_de_l_eleve", "Assiduité"],
    ["accompagnement_de_l_aesh", "Accomp. AESH"], ["nombre_d_heures_aesh", "Heures AESH"],
    ["pourcentage_de_temps_passe_en_classe_de_reference_par_rapport_au_temps_de_scolarite", "Classe de réf."]] },
  { titre: "Diplômes en préparation", max: 1, axes: [["en_cours_de_prepration_du_dnb_pro", "DNB pro"], ["en_cours_de_prepration_du_cfg", "CFG"], ["en_cours_de_prepration_du_dnb", "DNB"]] },
  { titre: "Autonomie", max: 4, axes: [["autonomie_dans_les_transports_inv", "Transports"], ["entree_dans_la_tache_inv", "Entrée tâche"],
    ["maintien_dans_la_tache_inv", "Maintien tâche"], ["gestes_de_la_vie_quotidienne_inv", "Vie quotidienne"], ["vie_sociale_inv", "Vie sociale"]] }];
const STAGES = [["Entreprise", "Entreprise"], ["Champ_professionnel", "Champ"], ["Dates_et_durees", "Dates"], ["Objectifs", "Objectifs"],
  ["Interet", "Intérêt"], ["Assiduite_politesse", "Assiduité"], ["Communication", "Communication"], ["Comprehension_consignes", "Consignes"],
  ["Respect_regles", "Règles"], ["Soin_habilete", "Soin"], ["Adaptation", "Adaptation"], ["Initiative", "Initiative"], ["Bilan_du_stage", "Bilan"]];
const MINI = [["Etablissement", "Établissement"], ["Champ_professionnel2", "Champ"], ["Dates_et_durees2", "Dates"], ["Objectifs2", "Objectifs"],
  ["Interet2", "Intérêt"], ["Assiduite_politesse2", "Assiduité"], ["Comprehension_consignes2", "Consignes"], ["Soin_habilete2", "Soin"],
  ["Initiative2", "Initiative"], ["Fatigabilite", "Fatigabilité"], ["Etre_en_relation", "Relation"], ["Bilan", "Bilan"]];

const etat = { vue: new URLSearchParams(location.search).get("page") === "commission" ? "com" : "pre",
  jury: "", recherche: "", dossier: null, etab: null, form: null, candidat: null, retour: null,
  masque: { fossile: true, sans_ulis: true, prive: true }, projection: false };
let db = { dem: [], voeux: [], stages: [], mini: [], form: [], etab: [] };

const $ = (id) => document.getElementById(id);
/* Construction du DOM sans innerHTML : les textes saisis par les familles ne sont jamais interprétés. */
function h(tag, attrs = {}, ...enfants) {
  const svg = ["svg", "polygon", "line", "text"].includes(tag);
  const el = svg ? document.createElementNS("http://www.w3.org/2000/svg", tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? "" : v);
  }
  for (const e of enfants.flat(Infinity)) if (e !== null && e !== undefined && e !== false) el.append(e);
  return el;
}
const txt = (v) => (v === null || v === undefined || v === "" || v === "CENSORED" || Array.isArray(v) ? "" : String(v));
const date = (v) => (typeof v === "number" ? new Date(v * 1000).toLocaleDateString("fr-FR", { timeZone: "UTC" }) : "—");
const nom = (d) => `${txt(d.Nom2) || txt(d.nom)} ${txt(d.Prenom2) || txt(d.prenom)}`.trim() || `Dossier ${txt(d.dossier_number)}`;
const parId = (t, id) => db[t].find((r) => r.id === id);
const tri = (a, b) => a.localeCompare(b, "fr", { numeric: true });

function alerte(type, message) {
  $("alerte").replaceChildren(message ? h("div", { class: `fr-alert fr-alert--${type} fr-alert--sm` }, h("p", {}, message)) : "");
  if (type === "success") setTimeout(() => $("alerte").replaceChildren(), 2000);
}
function lignes(t) {
  return (t.id || []).map((id, i) => Object.fromEntries(Object.keys(t).map((k) => [k, t[k][i]])));
}
async function charger() {
  try {
    const cles = Object.keys(T);
    const tables = await Promise.all(cles.map((k) => grist.docApi.fetchTable(T[k])));
    cles.forEach((k, i) => { db[k] = lignes(tables[i]); });
    rendre();
  } catch (e) { alerte("error", `Lecture impossible : ${e.message}`); }
}
async function ecrire(cle, id, champ, valeur, redessiner = true) {
  const ligne = parId(cle, id), avant = ligne[champ];
  if (avant === valeur) return;
  ligne[champ] = valeur;
  try {
    await grist.docApi.applyUserActions([["UpdateRecord", T[cle], id, { [champ]: valeur }]]);
    alerte("success", "Enregistré");
    if (redessiner) await charger();   // relit les colonnes formule (statut, état des vœux)
  } catch (e) { ligne[champ] = avant; alerte("error", `Non enregistré : ${e.message}`); rendre(); }
}

/* ---------- Composants ---------- */
function choix(id, libelle, valeur, options, onchange, cache = true) {
  const s = h("select", { class: "fr-select", id, onchange: (e) => onchange(e.target.value) },
    h("option", { value: "" }, "—"), options.map((o) => h("option", { value: o }, o)));
  s.value = txt(valeur);
  if (cache) { s.setAttribute("aria-label", libelle); return s; }
  return h("div", { class: "fr-select-group" }, h("label", { class: "fr-label", for: id }, libelle), s);
}
const badge = (texte, type) => h("p", { class: `fr-badge fr-badge--sm fr-badge--no-icon${type ? ` fr-badge--${type}` : ""} fr-mb-0` }, texte);
const badgeEval = (d) => { const s = txt(d.statut_eval); return badge(s || "—", s === "Évalué" ? "success" : s.startsWith("En cours") ? "info" : ""); };
const badgeEtat = (v) => badge({ retenu: "Retenu", abandonné: "Abandonné" }[v.Etat] || "En attente", v.Etat === "retenu" ? "success" : "");
function tableau(colonnes, rangs) {
  return h("div", { class: "defile" }, h("table", { class: "tableau" },
    h("thead", {}, h("tr", {}, colonnes.map((c) => h("th", { scope: "col" }, c)))), h("tbody", {}, rangs)));
}
const carte = (titre, ...contenu) => h("section", { class: "carte" }, h("h2", {}, titre), contenu);

function radar(d, { titre, max, axes }) {
  const n = axes.length, c = [180, 125], R = 80;
  const pt = (i, r) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / n; return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]; };
  const poly = (f) => axes.map((_, i) => pt(i, f(i)).join(",")).join(" ");
  const vals = axes.map(([col]) => { const v = parseFloat(d[col]); return Number.isFinite(v) ? Math.max(0, Math.min(v, max)) : null; });
  const resume = axes.map(([, l], i) => `${l} : ${vals[i] ?? "non renseigné"}${vals[i] === null ? "" : ` sur ${max}`}`).join(", ");
  return h("figure", { class: "fr-m-0" }, h("figcaption", { class: "fr-text--bold fr-text--sm fr-mb-0" }, titre),
    h("svg", { class: "radar", viewBox: "0 0 360 250", role: "img", "aria-label": `${titre}. ${resume}` },
      Array.from({ length: Math.min(max, 5) }, (_, k) => h("polygon", { class: "trame", points: poly(() => (R * (k + 1)) / Math.min(max, 5)) })),
      h("polygon", { class: "valeurs", points: poly((i) => (R * (vals[i] || 0)) / max) }),
      axes.map(([, l], i) => { const [x, y] = pt(i, R + 14);
        return h("text", { x, y, "text-anchor": Math.abs(x - c[0]) < 10 ? "middle" : x > c[0] ? "start" : "end" }, `${l} ${vals[i] ?? "–"}`); })));
}
const radarEvals = (d) => radar(d, { titre: "Évaluation pré-commission", max: 5, axes: EVALS.map(([c, l]) => [c, l.split(" ")[0]]) });

/* ---------- Pré-commission ---------- */
function dossiersVisibles() {
  const q = etat.recherche.toLocaleLowerCase("fr");
  return db.dem.filter((d) => (!etat.jury || txt(d.num_jury) === etat.jury) && nom(d).toLocaleLowerCase("fr").includes(q))
    .sort((a, b) => tri(nom(a), nom(b)));
}
function listeDossiers() {
  const liste = dossiersVisibles();
  return h("ul", { class: "liste", id: "liste" }, liste.map((d) => h("li", {}, h("button", { type: "button", "aria-current": String(d.id === etat.dossier),
    onclick: () => { etat.dossier = d.id; rendre(); } }, h("span", {}, nom(d)), badgeEval(d)))));
}
function vuePre() {
  const liste = dossiersVisibles();
  if (!liste.some((d) => d.id === etat.dossier) && !etat.retour) etat.dossier = liste[0]?.id ?? null;
  const faits = liste.filter((d) => d.statut_eval === "Évalué").length;
  const recherche = h("input", { class: "fr-input", id: "recherche", type: "search", "aria-label": "Rechercher un candidat", placeholder: "Rechercher", value: etat.recherche,
    oninput: (e) => { etat.recherche = e.target.value; $("liste").replaceWith(listeDossiers()); } });
  $("colonne").replaceChildren(h("p", { class: "fr-text--sm fr-mb-1w" }, `${faits} / ${liste.length} dossiers évalués`), recherche, listeDossiers());
  const d = parId("dem", etat.dossier);
  if (!d) return [h("p", { class: "vide" }, "Aucun dossier pour ce filtre.")];

  const pas = (sens) => { const i = liste.findIndex((x) => x.id === d.id) + sens; if (liste[i]) { etat.dossier = liste[i].id; rendre(); } };
  const lien = txt(d.Pieces_jointes).match(/\((https:\/\/demarche\.numerique\.gouv\.fr\/[^)\s]+)\)/);
  const voeux = db.voeux.filter((v) => v.dossier_number === d.id && !v.fossile).sort((a, b) => a.Rang_du_voeu - b.Rang_du_voeu);
  const stages = (cle) => db[cle].filter((s) => s.dossier_number === d.id && s.valide !== false);
  const tableStages = (cle, cols, max) => stages(cle).length
    ? tableau(cols.map((c) => c[1]), stages(cle).map((s) => h("tr", {}, cols.map(([c]) => h("td", {}, s[c] === 0 ? "–" : txt(s[c]) || "–")))))
    : h("p", { class: "vide" }, "Aucun.");
  const avis = AVIS.filter(([c]) => txt(d[c]));

  return [
    h("div", { class: "entete" }, h("h1", {}, nom(d)),
      h("div", {}, etat.retour && h("button", { type: "button", class: "fr-btn fr-btn--sm fr-mr-1w", onclick: retourCommission }, "Retour à la formation"),
        h("button", { type: "button", class: "fr-btn fr-btn--sm fr-btn--tertiary fr-mr-1w", onclick: () => pas(-1) }, "Précédent"),
        h("button", { type: "button", class: "fr-btn fr-btn--sm fr-btn--tertiary", onclick: () => pas(1) }, "Suivant"))),
    h("p", { class: "fr-mb-1w" }, `Né(e) le ${date(d.DDN)} · ${txt(d.Scolarite_actuelle) || "scolarité non renseignée"} · Jury ${txt(d.num_jury) || "—"} `,
      lien && h("a", { class: "fr-link fr-link--sm", href: lien[1], target: "_blank", rel: "noopener noreferrer" }, "Pièces jointes")),
    txt(d.situation_particuliere) && h("div", { class: "fr-alert fr-alert--warning fr-alert--sm fr-mb-2w" }, h("p", {}, `Situation particulière : ${d.situation_particuliere}`)),
    carte("Vœux", voeux.length ? tableau(["Rang", "Vœu", "Pertinence", "Décision", "État", ""], voeux.map((v) => h("tr", {},
      h("td", {}, txt(v.Rang_du_voeu)), h("td", {}, txt(v.Voeux)),
      h("td", {}, choix(`p${v.id}`, `Pertinence du vœu ${v.Rang_du_voeu}`, v.Pertinence_du_voeu2, PERTINENCE, (x) => ecrire("voeux", v.id, "Pertinence_du_voeu2", x))),
      h("td", {}, choix(`a${v.id}`, `Décision pour le vœu ${v.Rang_du_voeu}`, v.Admis, DECISIONS, (x) => ecrire("voeux", v.id, "Admis", x))),
      h("td", {}, badgeEtat(v)),
      h("td", {}, v.formation_etendue ? h("button", { type: "button", class: "fr-btn fr-btn--sm fr-btn--tertiary-no-outline", onclick: () => voirFormation(v) }, "Autres candidats") : ""))))
      : h("p", { class: "vide" }, "Aucun vœu.")),
    h("div", { class: "duo" },
      h("div", {},
        carte("Évaluation du binôme (1 : minimum, 5 : maximum)", h("div", { class: "grille-eval" },
          EVALS.map(([c, l]) => choix(c, l, d[c], ["1", "2", "3", "4", "5"], (x) => ecrire("dem", d.id, c, x), false)),
          h("div", { class: "fr-input-group" }, h("label", { class: "fr-label", for: "prio" }, "Formation prioritaire"),
            h("input", { class: "fr-input", id: "prio", value: txt(d.EVAL_formation_prioritaire), onchange: (e) => ecrire("dem", d.id, "EVAL_formation_prioritaire", e.target.value, false) })))),
        carte("Avis et éléments du dossier", avis.length ? avis.map(([c, l]) => h("div", {}, h("h3", { class: "fr-text--sm fr-text--bold fr-mb-0" }, l),
          h("p", { class: "texte fr-text--sm" }, txt(d[c])))) : h("p", { class: "vide" }, "Aucun avis saisi."))),
      h("div", {}, h("section", { class: "carte" }, RADARS.map((r) => radar(d, r))))),
    carte("Stages (notés de 1 à 3)", tableStages("stages", STAGES)),
    carte("Mini-stages (notés de 1 à 3)", tableStages("mini", MINI))];
}

/* ---------- Commission d'affectation ---------- */
const etabsVisibles = () => db.etab.filter((e) => !["fossile", "sans_ulis", "prive"].some((k) => etat.masque[k] && e[k]))
  .sort((a, b) => tri(txt(a.Commune), txt(b.Commune)) || tri(txt(a.Etablissement), txt(b.Etablissement)));
const candidats = (f) => db.voeux.filter((v) => !v.fossile && (v.formation_etendue ? v.formation_etendue === f.id : v.Voeux === f.formation_etendue) && (!etat.jury || txt(v.num_jury) === etat.jury))
  .sort((a, b) => (a.pertinence_indice || 9) - (b.pertinence_indice || 9) || a.Rang_du_voeu - b.Rang_du_voeu);

function voirFormation(v) {
  const f = parId("form", v.formation_etendue);
  if (!f) return alerte("warning", "Formation introuvable.");
  const e = parId("etab", f.etablissement);
  if (e) for (const k of Object.keys(etat.masque)) if (e[k]) etat.masque[k] = false;
  Object.assign(etat, { vue: "com", etab: f.etablissement, form: f.id, candidat: v.id, retour: null });
  rendre(); $("contenu").focus(); scrollTo(0, 0);
}
function voirDossier(v) {
  Object.assign(etat, { retour: { etab: etat.etab, form: etat.form, candidat: v.id }, vue: "pre", dossier: v.dossier_number, projection: false });
  rendre(); scrollTo(0, 0);
}
function retourCommission() { Object.assign(etat, etat.retour, { vue: "com", retour: null }); rendre(); }

function vueCom() {
  const etabs = etabsVisibles();
  const nb = (e) => db.form.filter((f) => (f.etablissement || 0) === e.id).reduce((s, f) => s + candidats(f).length, 0);
  if (!etabs.some((e) => e.id === etat.etab)) etat.etab = (etabs.find(nb) || etabs[0])?.id ?? null;
  const filtres = h("fieldset", { class: "fr-fieldset filtres fr-mb-0" }, h("legend", { class: "fr-text--sm fr-mb-0" }, "Masquer"),
    [["sans_ulis", "Sans ULIS"], ["prive", "Privés"], ["fossile", "Fossiles"]].map(([k, l]) => h("div", { class: "fr-checkbox-group fr-checkbox-group--sm fr-mr-2w" },
      h("input", { type: "checkbox", id: `m-${k}`, checked: etat.masque[k], onchange: (e) => { etat.masque[k] = e.target.checked; rendre(); } }),
      h("label", { class: "fr-label", for: `m-${k}` }, l))));
  $("colonne").replaceChildren(filtres, h("ul", { class: "liste" }, etabs.map((e) => h("li", {}, h("button", { type: "button", "aria-current": String(e.id === etat.etab),
    onclick: () => { etat.etab = e.id; etat.form = null; rendre(); } }, h("span", {}, txt(e.Etablissement)), badge(String(nb(e))))))));
  const e = parId("etab", etat.etab);
  if (!e) return [h("p", { class: "vide" }, "Aucun établissement pour ces filtres.")];
  const forms = db.form.filter((f) => f.etablissement === e.id).sort((a, b) => candidats(b).length - candidats(a).length || tri(txt(a.filiere), txt(b.filiere)));
  if (!forms.some((f) => f.id === etat.form)) etat.form = forms[0]?.id ?? null;
  const f = parId("form", etat.form);
  const liste = f ? candidats(f) : [];
  if (!liste.some((v) => v.id === etat.candidat)) etat.candidat = liste[0]?.id ?? null;
  const choisi = liste.find((v) => v.id === etat.candidat);
  const d = choisi && parId("dem", choisi.dossier_number);
  const admis = liste.filter((v) => v.Admis === "Admis").length;
  const voeux = (v) => db.voeux.filter((x) => x.dossier_number === v.dossier_number && !x.fossile).sort((a, b) => a.Rang_du_voeu - b.Rang_du_voeu);

  return [
    h("div", { class: "entete" }, h("h1", {}, txt(e.Etablissement))),
    h("ul", { class: "formations", "aria-label": "Formations" }, forms.map((x) => h("li", { class: "fr-p-0" }, h("button", { type: "button",
      class: "fr-tag", "aria-pressed": String(x.id === etat.form), onclick: () => { etat.form = x.id; rendre(); } },
      `${txt(x.filiere)} (${candidats(x).length})`)))),
    f && h("p", { class: "fr-mb-1w" }, `${txt(f.type_de_formation)} · ${liste.length} candidat(s), ${admis} admis`),
    carte("Candidats, par pertinence puis rang du vœu", liste.length ? tableau(["Élève", "Rang", "Pertinence", "Décision", "Note", "État"],
      liste.map((v) => h("tr", { "aria-selected": String(v.id === etat.candidat) },
        h("td", {}, h("button", { type: "button", class: "fr-link fr-link--sm", onclick: () => { etat.candidat = v.id; rendre(); } }, nom(parId("dem", v.dossier_number) || v)),
          h("br"), h("span", { class: "fr-text--xs" }, `Jury ${txt(v.num_jury) || "—"}`)),
        h("td", {}, txt(v.Rang_du_voeu)),
        h("td", {}, choix(`p${v.id}`, "Pertinence", v.Pertinence_du_voeu2, PERTINENCE, (x) => ecrire("voeux", v.id, "Pertinence_du_voeu2", x))),
        h("td", {}, choix(`a${v.id}`, "Décision", v.Admis, DECISIONS, (x) => ecrire("voeux", v.id, "Admis", x))),
        h("td", {}, h("input", { class: "fr-input", id: `n${v.id}`, "aria-label": "Note", value: txt(v.Note), onchange: (ev) => ecrire("voeux", v.id, "Note", ev.target.value, false) })),
        h("td", {}, badgeEtat(v))))) : h("p", { class: "vide" }, "Aucun candidat sur cette formation.")),
    d && h("div", { class: "duo" },
      carte(nom(d), h("p", { class: "fr-mb-1w" }, `Né(e) le ${date(d.DDN)} · ${txt(d.Scolarite_actuelle)}`),
        txt(d.situation_particuliere) && h("p", {}, badge(`Situation particulière : ${d.situation_particuliere}`, "warning")),
        h("p", {}, `Formation prioritaire selon le binôme : ${txt(d.EVAL_formation_prioritaire) || "—"}`),
        h("h3", { class: "fr-text--md fr-mb-1w" }, "Ses vœux"),
        tableau(["Rang", "Vœu", "Pertinence", "État"], voeux(choisi).map((v) => h("tr", {}, h("td", {}, txt(v.Rang_du_voeu)), h("td", {}, txt(v.Voeux)),
          h("td", {}, txt(v.Pertinence_du_voeu2) || "—"), h("td", {}, badgeEtat(v))))),
        h("button", { type: "button", class: "fr-btn fr-btn--sm fr-btn--secondary fr-mt-2w hors-projection", onclick: () => voirDossier(choisi) }, "Ouvrir le dossier complet")),
      h("section", { class: "carte" }, radarEvals(d)))];
}

/* ---------- Rendu ---------- */
function rendre() {
  const focus = document.activeElement?.id;
  const jurys = [...new Set(db.dem.map((d) => txt(d.num_jury)).filter(Boolean))].sort(tri);
  $("jury").replaceChildren(h("option", { value: "" }, "Tous"), ...jurys.map((j) => h("option", { value: j }, j)));
  $("jury").value = etat.jury;
  for (const [id, v] of [["vue-pre", "pre"], ["vue-com", "com"]]) {
    $(id).classList.toggle("fr-btn--secondary", etat.vue !== v);
    $(id).setAttribute("aria-current", String(etat.vue === v));
  }
  if (etat.vue !== "com") etat.projection = false;
  $("btn-proj").hidden = etat.vue !== "com";
  $("btn-proj").setAttribute("aria-pressed", String(etat.projection));
  document.body.classList.toggle("projection", etat.projection);
  $("contenu").replaceChildren(...(etat.vue === "pre" ? vuePre() : vueCom()).filter(Boolean));
  if (focus) $(focus)?.focus({ preventScroll: true });
}

$("vue-pre").onclick = () => { etat.vue = "pre"; etat.retour = null; rendre(); };
$("vue-com").onclick = () => { etat.vue = "com"; etat.retour = null; rendre(); };
$("jury").onchange = (e) => { etat.jury = e.target.value; etat.retour = null; rendre(); };
$("btn-proj").onclick = () => { etat.projection = !etat.projection; rendre(); };
$("btn-maj").onclick = charger;
/* En projection : ↑ ↓ pour passer d'un candidat à l'autre, Échap pour sortir. */
document.addEventListener("keydown", (e) => {
  if (!etat.projection || e.target.closest("select, input")) return;
  if (e.key === "Escape") { etat.projection = false; return rendre(); }
  const sens = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  const f = sens && parId("form", etat.form);
  if (!f) return;
  const l = candidats(f), suivant = l[l.findIndex((v) => v.id === etat.candidat) + sens];
  if (suivant) { e.preventDefault(); etat.candidat = suivant.id; rendre(); }
});

grist.ready({ requiredAccess: "full" });
charger();
