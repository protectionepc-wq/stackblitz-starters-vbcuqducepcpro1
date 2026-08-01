import { aujourdhui, joursEntre, norm } from './format';
import { CHECKLIST_KEYS, STATUTS_CHANTIER } from './schema';

/** Avancement de la checklist sécurité d'un chantier. */
export function avancementChecklist(chantier) {
  const checklist = chantier?.checklist || {};
  const total = CHECKLIST_KEYS.length;
  const faits = CHECKLIST_KEYS.filter((k) => checklist[k]).length;
  return { total, faits, pct: total ? Math.round((faits / total) * 100) : 0 };
}

/** Avancement d'un chantier d'après ses phases terminées. */
export function avancementPhases(phases = []) {
  const total = phases.length;
  const faites = phases.filter((p) => p.statut === 'terminee').length;
  return { total, faites, pct: total ? Math.round((faites / total) * 100) : 0 };
}

/** Regroupe les enfants par chantier_id (une seule passe par table). */
export function indexerParChantier(lignes = []) {
  const index = new Map();
  for (const ligne of lignes) {
    const liste = index.get(ligne.chantier_id);
    if (liste) liste.push(ligne);
    else index.set(ligne.chantier_id, [ligne]);
  }
  return index;
}

/** Assemble un chantier avec ses phases, notes, photos et documents. */
export function dossierChantier(donnees, chantierId) {
  const chantier = donnees.chantiers.find((c) => c.id === chantierId) || null;
  if (!chantier) return null;
  const parDate = (a, b) => new Date(a.created_at) - new Date(b.created_at);
  return {
    chantier,
    phases: donnees.chantier_phases
      .filter((p) => p.chantier_id === chantierId)
      .sort((a, b) => a.ordre - b.ordre || parDate(a, b)),
    notes: donnees.chantier_notes.filter((n) => n.chantier_id === chantierId).sort(parDate).reverse(),
    photos: donnees.chantier_photos.filter((p) => p.chantier_id === chantierId).sort(parDate),
    documents: donnees.chantier_documents.filter((d) => d.chantier_id === chantierId).sort(parDate),
  };
}

const TRIS = {
  recent: (a, b) => new Date(b.updated_at) - new Date(a.updated_at),
  debut: (a, b) => (a.date_debut || '9999').localeCompare(b.date_debut || '9999'),
  fin: (a, b) => (a.date_fin || '9999').localeCompare(b.date_fin || '9999'),
  reference: (a, b) => a.reference.localeCompare(b.reference, 'fr'),
  client: (a, b) => a.client.localeCompare(b.client, 'fr'),
};

export const OPTIONS_TRI = [
  { valeur: 'recent', label: 'Modifié récemment' },
  { valeur: 'debut', label: 'Date de début' },
  { valeur: 'fin', label: 'Date de fin' },
  { valeur: 'reference', label: 'Référence (A→Z)' },
  { valeur: 'client', label: 'Client (A→Z)' },
];

/** Recherche plein texte + filtres de la liste des chantiers. */
export function filtrerChantiers(chantiers, { recherche = '', statut = 'tous', responsable = 'tous', archives = false, tri = 'recent' } = {}) {
  const q = norm(recherche).trim();
  const mots = q ? q.split(/\s+/) : [];
  const resultat = chantiers.filter((c) => {
    if (archives ? !c.archived_at : !!c.archived_at) return false;
    if (statut !== 'tous' && c.statut !== statut) return false;
    if (responsable !== 'tous' && (c.responsable || '') !== responsable) return false;
    if (!mots.length) return true;
    const foin = norm([c.reference, c.client, c.adresse, c.responsable, c.remarques_securite].join(' '));
    return mots.every((m) => foin.includes(m));
  });
  return resultat.sort(TRIS[tri] || TRIS.recent);
}

export const listeResponsables = (chantiers) =>
  [...new Set(chantiers.map((c) => c.responsable).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));

/** Indicateurs du tableau de bord. */
export function statistiques(donnees) {
  const actifs = donnees.chantiers.filter((c) => !c.archived_at);
  const parStatut = Object.fromEntries(STATUTS_CHANTIER.map((s) => [s, 0]));
  for (const c of actifs) parStatut[c.statut] = (parStatut[c.statut] || 0) + 1;

  const jour = aujourdhui();
  const enRetard = actifs.filter(
    (c) => c.statut !== 'termine' && c.date_fin && joursEntre(jour, c.date_fin) < 0,
  );
  const aVenir = actifs
    .filter((c) => c.date_debut && joursEntre(jour, c.date_debut) >= 0 && c.statut !== 'termine')
    .sort((a, b) => a.date_debut.localeCompare(b.date_debut));
  const checklistsIncompletes = actifs.filter(
    (c) => c.statut !== 'a_preparer' && avancementChecklist(c).pct < 100,
  );
  const aSurveiller = actifs.filter(
    (c) => c.action_corrective_necessaire || c.gravite !== 'faible' || c.reserves,
  );

  return {
    total: actifs.length,
    archives: donnees.chantiers.length - actifs.length,
    parStatut,
    enRetard,
    aVenir,
    checklistsIncompletes,
    aSurveiller,
    photos: donnees.chantier_photos.length,
    documents: donnees.chantier_documents.length,
    notes: donnees.chantier_notes.length,
    phases: donnees.chantier_phases.length,
    phasesEnCours: donnees.chantier_phases.filter((p) => p.statut === 'en_cours').length,
  };
}

/** Volume de chantiers démarrés par mois, sur les `nb` derniers mois. */
export function activiteParMois(chantiers, nb = 8) {
  const maintenant = new Date();
  const mois = [];
  for (let i = nb - 1; i >= 0; i--) {
    const d = new Date(maintenant.getFullYear(), maintenant.getMonth() - i, 1);
    mois.push({ cle: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, date: d, nb: 0 });
  }
  const index = new Map(mois.map((m) => [m.cle, m]));
  for (const c of chantiers) {
    const ref = c.date_debut || c.created_at;
    if (!ref) continue;
    const cle = ref.slice(0, 7);
    const entree = index.get(cle);
    if (entree) entree.nb += 1;
  }
  return mois;
}

/** Phases planifiées triées par date, pour l'écran Planning. */
export function planning(donnees, { depuis = null, statut = 'tous' } = {}) {
  const chantiers = new Map(donnees.chantiers.map((c) => [c.id, c]));
  return donnees.chantier_phases
    .filter((p) => {
      const c = chantiers.get(p.chantier_id);
      if (!c || c.archived_at) return false;
      if (statut !== 'tous' && p.statut !== statut) return false;
      if (depuis && (p.date_fin || p.date_debut || '9999') < depuis) return false;
      return true;
    })
    .map((p) => ({ ...p, chantier: chantiers.get(p.chantier_id) }))
    .sort((a, b) => (a.date_debut || '9999').localeCompare(b.date_debut || '9999'));
}
