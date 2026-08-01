import { useMemo, useState } from 'react';
import CarteChantier from '../components/CarteChantier';
import { Section, Vide } from '../components/ui';
import { STATUTS_CHANTIER, statutMeta } from '../lib/schema';
import { OPTIONS_TRI, filtrerChantiers, indexerParChantier, listeResponsables } from '../lib/selecteurs';

export default function ListeChantiers({ donnees, onOuvrirChantier, onNouveau }) {
  const [recherche, setRecherche] = useState('');
  const [statut, setStatut] = useState('tous');
  const [responsable, setResponsable] = useState('tous');
  const [tri, setTri] = useState('recent');
  const [archives, setArchives] = useState(false);

  const phasesParChantier = useMemo(() => indexerParChantier(donnees.chantier_phases), [donnees.chantier_phases]);
  const photosParChantier = useMemo(() => indexerParChantier(donnees.chantier_photos), [donnees.chantier_photos]);
  const responsables = useMemo(() => listeResponsables(donnees.chantiers), [donnees.chantiers]);

  const nbArchives = donnees.chantiers.filter((c) => c.archived_at).length;

  const resultats = useMemo(
    () => filtrerChantiers(donnees.chantiers, { recherche, statut, responsable, archives, tri }),
    [donnees.chantiers, recherche, statut, responsable, archives, tri],
  );

  const compte = (s) =>
    donnees.chantiers.filter((c) => (archives ? !!c.archived_at : !c.archived_at) && c.statut === s).length;

  return (
    <>
      <div className="barre-outils">
        <input
          className="saisie"
          type="search"
          placeholder="Rechercher (référence, client, adresse…)"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />
        <select className="saisie" style={{ width: 'auto' }} value={tri} onChange={(e) => setTri(e.target.value)} aria-label="Tri">
          {OPTIONS_TRI.map((o) => (
            <option key={o.valeur} value={o.valeur}>
              {o.label}
            </option>
          ))}
        </select>
        {responsables.length > 1 && (
          <select className="saisie" style={{ width: 'auto' }} value={responsable} onChange={(e) => setResponsable(e.target.value)} aria-label="Responsable">
            <option value="tous">Tous les responsables</option>
            {responsables.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        )}
        <button className="btn btn--principal" onClick={onNouveau}>
          + Chantier
        </button>
      </div>

      <div className="filtres" role="group" aria-label="Filtrer par statut">
        <button type="button" className="filtre" aria-pressed={statut === 'tous'} onClick={() => setStatut('tous')}>
          Tous
        </button>
        {STATUTS_CHANTIER.map((s) => (
          <button key={s} type="button" className="filtre" aria-pressed={statut === s} onClick={() => setStatut(s)}>
            {statutMeta(s).label} ({compte(s)})
          </button>
        ))}
        {nbArchives > 0 && (
          <button type="button" className="filtre" aria-pressed={archives} onClick={() => setArchives((a) => !a)}>
            📦 Archivés ({nbArchives})
          </button>
        )}
      </div>

      <Section titre={archives ? 'Chantiers archivés' : 'Chantiers'} compteur={resultats.length}>
        {resultats.length ? (
          <div className="grille grille--chantiers">
            {resultats.map((c) => (
              <CarteChantier
                key={c.id}
                chantier={c}
                phases={phasesParChantier.get(c.id) || []}
                photos={(photosParChantier.get(c.id) || []).length}
                onOuvrir={onOuvrirChantier}
              />
            ))}
          </div>
        ) : (
          <Vide
            icone="🔍"
            titre="Aucun résultat"
            texte="Modifiez la recherche ou les filtres."
            action={
              <button
                className="btn"
                onClick={() => {
                  setRecherche('');
                  setStatut('tous');
                  setResponsable('tous');
                  setArchives(false);
                }}
              >
                Réinitialiser les filtres
              </button>
            }
          />
        )}
      </Section>
    </>
  );
}
