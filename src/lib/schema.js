// Modèle de données EPC Pro — aligné sur le format de sauvegarde (export Supabase v1).
// Les clés techniques (a_preparer, en_cours, ...) sont conservées telles quelles
// pour que l'import/export d'une sauvegarde reste réversible.

export const STATUTS_CHANTIER = ['a_preparer', 'en_cours', 'termine'];

export const STATUT_META = {
  a_preparer: { label: 'À préparer', color: '#6366F1', bg: '#EEF2FF', icon: '◷' },
  en_cours: { label: 'En cours', color: '#F59E0B', bg: '#FFFBEB', icon: '▶' },
  termine: { label: 'Terminé', color: '#10B981', bg: '#ECFDF5', icon: '✓' },
};

export const STATUTS_PHASE = ['a_faire', 'en_cours', 'terminee'];

export const PHASE_STATUT_META = {
  a_faire: { label: 'À faire', color: '#6366F1', bg: '#EEF2FF' },
  en_cours: { label: 'En cours', color: '#F59E0B', bg: '#FFFBEB' },
  terminee: { label: 'Terminée', color: '#10B981', bg: '#ECFDF5' },
};

export const TYPES_PHASE = ['pose', 'depose'];

export const TYPE_PHASE_META = {
  pose: { label: 'Pose', icon: '⬆' },
  depose: { label: 'Dépose', icon: '⬇' },
};

export const GRAVITES = ['faible', 'moyenne', 'elevee'];

export const GRAVITE_META = {
  faible: { label: 'Faible', color: '#10B981', bg: '#ECFDF5' },
  moyenne: { label: 'Moyenne', color: '#F97316', bg: '#FFF7ED' },
  elevee: { label: 'Élevée', color: '#EF4444', bg: '#FEF2F2' },
};

export const CATEGORIES_PHOTO = ['avant', 'pendant', 'apres'];

export const CATEGORIE_PHOTO_META = {
  avant: { label: 'Avant', color: '#6366F1' },
  pendant: { label: 'Pendant', color: '#F59E0B' },
  apres: { label: 'Après', color: '#10B981' },
};

// Checklist sécurité : ordre d'affichage et libellés métier.
export const CHECKLIST_ITEMS = [
  { key: 'acces_securise', label: 'Accès sécurisé', groupe: 'Préparation' },
  { key: 'balisage', label: 'Balisage en place', groupe: 'Préparation' },
  { key: 'supports_verifies', label: 'Supports vérifiés', groupe: 'Préparation' },
  { key: 'ancrages_verifies', label: 'Ancrages vérifiés', groupe: 'Installation' },
  { key: 'filets_poses', label: 'Filets posés', groupe: 'Installation' },
  { key: 'fixations_controlees', label: 'Fixations contrôlées', groupe: 'Installation' },
  { key: 'tension_controlee', label: 'Tension contrôlée', groupe: 'Installation' },
  { key: 'zone_nettoyee', label: 'Zone nettoyée', groupe: 'Réception' },
  { key: 'controle_final', label: 'Contrôle final', groupe: 'Réception' },
];

export const CHECKLIST_KEYS = CHECKLIST_ITEMS.map((i) => i.key);

export const CHECKLIST_GROUPES = ['Préparation', 'Installation', 'Réception'];

export const emptyChecklist = () =>
  CHECKLIST_KEYS.reduce((acc, k) => {
    acc[k] = false;
    return acc;
  }, {});

export const statutMeta = (s) => STATUT_META[s] || STATUT_META.a_preparer;
export const phaseStatutMeta = (s) => PHASE_STATUT_META[s] || PHASE_STATUT_META.a_faire;
export const graviteMeta = (g) => GRAVITE_META[g] || GRAVITE_META.faible;
export const photoCatMeta = (c) => CATEGORIE_PHOTO_META[c] || CATEGORIE_PHOTO_META.pendant;

/** Complète un chantier importé avec toutes les colonnes attendues. */
export function normaliserChantier(c = {}) {
  const checklist = { ...emptyChecklist(), ...(c.checklist || {}) };
  return {
    id: c.id || uid(),
    reference: c.reference || '',
    client: c.client || '',
    adresse: c.adresse || '',
    date_debut: c.date_debut || null,
    date_fin: c.date_fin || null,
    responsable: c.responsable || '',
    statut: STATUTS_CHANTIER.includes(c.statut) ? c.statut : 'a_preparer',
    checklist,
    remarques_securite: c.remarques_securite || '',
    reserves: c.reserves || '',
    gravite: GRAVITES.includes(c.gravite) ? c.gravite : 'faible',
    action_corrective_necessaire: !!c.action_corrective_necessaire,
    action_corrective_demandee: c.action_corrective_demandee || '',
    created_at: c.created_at || new Date().toISOString(),
    updated_at: c.updated_at || new Date().toISOString(),
    lat: typeof c.lat === 'number' ? c.lat : null,
    lng: typeof c.lng === 'number' ? c.lng : null,
    archived_at: c.archived_at || null,
  };
}

export function normaliserPhase(p = {}) {
  return {
    id: p.id || uid(),
    chantier_id: p.chantier_id,
    nom: p.nom || '',
    description: p.description ?? null,
    date_debut: p.date_debut || null,
    date_fin: p.date_fin || null,
    statut: STATUTS_PHASE.includes(p.statut) ? p.statut : 'a_faire',
    ordre: Number.isFinite(p.ordre) ? p.ordre : 0,
    type_phase: TYPES_PHASE.includes(p.type_phase) ? p.type_phase : null,
    created_at: p.created_at || new Date().toISOString(),
    updated_at: p.updated_at || new Date().toISOString(),
  };
}

export function normaliserNote(n = {}) {
  return {
    id: n.id || uid(),
    chantier_id: n.chantier_id,
    contenu: n.contenu || '',
    auteur: n.auteur ?? null,
    created_at: n.created_at || new Date().toISOString(),
    updated_at: n.updated_at || new Date().toISOString(),
  };
}

export function normaliserPhoto(p = {}) {
  return {
    id: p.id || uid(),
    chantier_id: p.chantier_id,
    categorie: CATEGORIES_PHOTO.includes(p.categorie) ? p.categorie : 'pendant',
    storage_path: p.storage_path || '',
    url: p.url || '',
    created_at: p.created_at || new Date().toISOString(),
  };
}

export function normaliserDocument(d = {}) {
  return {
    id: d.id || uid(),
    chantier_id: d.chantier_id,
    nom: d.nom || 'document',
    storage_path: d.storage_path || '',
    url: d.url || '',
    mime_type: d.mime_type || 'application/octet-stream',
    taille: Number.isFinite(d.taille) ? d.taille : 0,
    created_at: d.created_at || new Date().toISOString(),
  };
}

/** Identifiant local (les enregistrements importés gardent leur UUID Supabase). */
export function uid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return 'loc-' + Math.random().toString(36).slice(2, 12);
}
