import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  normaliserChantier,
  normaliserDocument,
  normaliserNote,
  normaliserPhase,
  normaliserPhoto,
  uid,
} from './schema';

// Le jeu de données de départ est optionnel : `src/data/backup.json` n'est pas versionné
// (il contient des données clients et des liens de stockage signés). S'il est absent,
// l'application démarre à vide et attend un import depuis les réglages.
const fichiersSeed = import.meta.glob('../data/backup.json', { eager: true });
const seed = Object.values(fichiersSeed)[0]?.default ?? null;

export const AVEC_SEED = seed !== null;
export const CLE_STOCKAGE = 'epc-pro.donnees.v1';
export const APP_NOM = 'EPC Pro';
export const VERSION_SAUVEGARDE = 1;

const TABLES = {
  chantiers: normaliserChantier,
  chantier_phases: normaliserPhase,
  chantier_notes: normaliserNote,
  chantier_photos: normaliserPhoto,
  chantier_documents: normaliserDocument,
};

const vide = () => ({
  chantiers: [],
  chantier_phases: [],
  chantier_notes: [],
  chantier_photos: [],
  chantier_documents: [],
  user_roles: [],
});

/** Applique les normalisations à un bloc `data` de sauvegarde. */
export function normaliserDonnees(data = {}) {
  const out = vide();
  for (const [table, normaliser] of Object.entries(TABLES)) {
    const lignes = Array.isArray(data[table]) ? data[table] : [];
    out[table] = lignes.map(normaliser);
  }
  out.user_roles = Array.isArray(data.user_roles) ? data.user_roles : [];
  return out;
}

/** Accepte soit un fichier de sauvegarde complet, soit un bloc `data` nu. */
export function extraireDonnees(json) {
  if (!json || typeof json !== 'object') throw new Error('Fichier illisible');
  const data = json.data && typeof json.data === 'object' ? json.data : json;
  if (!Array.isArray(data.chantiers)) {
    throw new Error("Format non reconnu : aucune liste « chantiers » n'a été trouvée");
  }
  return normaliserDonnees(data);
}

export const donneesInitiales = () => (seed ? extraireDonnees(seed) : vide());

function charger() {
  try {
    const brut = localStorage.getItem(CLE_STOCKAGE);
    if (!brut) return donneesInitiales();
    return normaliserDonnees(JSON.parse(brut));
  } catch (e) {
    console.warn('Sauvegarde locale illisible, retour aux données du fichier initial.', e);
    return donneesInitiales();
  }
}

function enregistrer(donnees) {
  try {
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify(donnees));
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : 'Écriture impossible';
  }
}

/** Construit un fichier de sauvegarde au même format que l'export d'origine. */
export function construireSauvegarde(donnees) {
  return {
    app: APP_NOM,
    version: VERSION_SAUVEGARDE,
    exported_at: new Date().toISOString(),
    counts: {
      chantiers: donnees.chantiers.length,
      phases: donnees.chantier_phases.length,
      notes: donnees.chantier_notes.length,
      photos: donnees.chantier_photos.length,
      documents: donnees.chantier_documents.length,
      user_roles: donnees.user_roles.length,
    },
    data: donnees,
  };
}

/** Fusion par id : les enregistrements entrants écrasent les existants. */
export function fusionner(actuel, entrant) {
  const out = vide();
  for (const table of Object.keys(out)) {
    const index = new Map((actuel[table] || []).map((l) => [l.id, l]));
    for (const ligne of entrant[table] || []) index.set(ligne.id, ligne);
    out[table] = [...index.values()];
  }
  return out;
}

const horodater = (o) => ({ ...o, updated_at: new Date().toISOString() });

/**
 * Source de vérité de l'application : données en mémoire, miroir dans
 * localStorage, et actions métier exposées aux écrans.
 */
export function useDonnees() {
  const [donnees, setDonnees] = useState(charger);
  const [erreurStockage, setErreurStockage] = useState(null);
  const premierRendu = useRef(true);

  useEffect(() => {
    if (premierRendu.current) {
      premierRendu.current = false;
      return;
    }
    setErreurStockage(enregistrer(donnees));
  }, [donnees]);

  const majTable = useCallback((table, fn) => {
    setDonnees((d) => ({ ...d, [table]: fn(d[table]) }));
  }, []);

  const actions = useMemo(
    () => ({
      // — Chantiers ———————————————————————————————————————————————
      creerChantier(valeurs) {
        const chantier = normaliserChantier({ ...valeurs, id: uid() });
        majTable('chantiers', (l) => [chantier, ...l]);
        return chantier;
      },
      majChantier(id, patch) {
        majTable('chantiers', (l) =>
          l.map((c) => (c.id === id ? horodater({ ...c, ...patch }) : c)),
        );
      },
      basculerChecklist(id, cle) {
        majTable('chantiers', (l) =>
          l.map((c) =>
            c.id === id
              ? horodater({ ...c, checklist: { ...c.checklist, [cle]: !c.checklist[cle] } })
              : c,
          ),
        );
      },
      archiverChantier(id, archiver = true) {
        majTable('chantiers', (l) =>
          l.map((c) =>
            c.id === id ? horodater({ ...c, archived_at: archiver ? new Date().toISOString() : null }) : c,
          ),
        );
      },
      supprimerChantier(id) {
        setDonnees((d) => ({
          ...d,
          chantiers: d.chantiers.filter((c) => c.id !== id),
          chantier_phases: d.chantier_phases.filter((p) => p.chantier_id !== id),
          chantier_notes: d.chantier_notes.filter((n) => n.chantier_id !== id),
          chantier_photos: d.chantier_photos.filter((p) => p.chantier_id !== id),
          chantier_documents: d.chantier_documents.filter((x) => x.chantier_id !== id),
        }));
      },

      // — Phases ——————————————————————————————————————————————————
      creerPhase(chantierId, valeurs) {
        setDonnees((d) => {
          const existantes = d.chantier_phases.filter((p) => p.chantier_id === chantierId);
          const ordre = existantes.reduce((max, p) => Math.max(max, p.ordre + 1), 0);
          const phase = normaliserPhase({ ...valeurs, id: uid(), chantier_id: chantierId, ordre });
          return { ...d, chantier_phases: [...d.chantier_phases, phase] };
        });
      },
      majPhase(id, patch) {
        majTable('chantier_phases', (l) =>
          l.map((p) => (p.id === id ? horodater({ ...p, ...patch }) : p)),
        );
      },
      supprimerPhase(id) {
        majTable('chantier_phases', (l) => l.filter((p) => p.id !== id));
      },

      // — Notes ———————————————————————————————————————————————————
      creerNote(chantierId, contenu, auteur) {
        const note = normaliserNote({ id: uid(), chantier_id: chantierId, contenu, auteur: auteur || null });
        majTable('chantier_notes', (l) => [...l, note]);
      },
      majNote(id, contenu) {
        majTable('chantier_notes', (l) =>
          l.map((n) => (n.id === id ? horodater({ ...n, contenu }) : n)),
        );
      },
      supprimerNote(id) {
        majTable('chantier_notes', (l) => l.filter((n) => n.id !== id));
      },

      // — Photos ——————————————————————————————————————————————————
      ajouterPhoto(chantierId, { url, categorie, storage_path }) {
        const photo = normaliserPhoto({
          id: uid(),
          chantier_id: chantierId,
          url,
          categorie,
          storage_path: storage_path || '',
        });
        majTable('chantier_photos', (l) => [...l, photo]);
      },
      majPhoto(id, patch) {
        majTable('chantier_photos', (l) => l.map((p) => (p.id === id ? { ...p, ...patch } : p)));
      },
      supprimerPhoto(id) {
        majTable('chantier_photos', (l) => l.filter((p) => p.id !== id));
      },

      // — Documents ———————————————————————————————————————————————
      ajouterDocument(chantierId, doc) {
        const document_ = normaliserDocument({ ...doc, id: uid(), chantier_id: chantierId });
        majTable('chantier_documents', (l) => [...l, document_]);
      },
      supprimerDocument(id) {
        majTable('chantier_documents', (l) => l.filter((d) => d.id !== id));
      },

      // — Sauvegardes —————————————————————————————————————————————
      remplacerTout(nouvelles) {
        setDonnees(nouvelles);
      },
      fusionnerAvec(entrantes) {
        setDonnees((d) => fusionner(d, entrantes));
      },
      reinitialiser() {
        setDonnees(donneesInitiales());
      },
    }),
    [majTable],
  );

  return { donnees, actions, erreurStockage };
}
