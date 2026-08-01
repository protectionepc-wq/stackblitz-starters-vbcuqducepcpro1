import { useMemo, useState } from 'react';
import { Badge, Section, Vide } from '../components/ui';
import { aujourdhui, fmtDate, fmtMoisAn, joursEntre, relatif } from '../lib/format';
import { STATUTS_PHASE, TYPE_PHASE_META, phaseStatutMeta } from '../lib/schema';
import { planning } from '../lib/selecteurs';

export default function Planning({ donnees, onOuvrirChantier }) {
  const [statut, setStatut] = useState('tous');
  const [aVenirSeulement, setAVenirSeulement] = useState(false);

  const phases = useMemo(
    () => planning(donnees, { statut, depuis: aVenirSeulement ? aujourdhui() : null }),
    [donnees, statut, aVenirSeulement],
  );

  // Regroupement par mois de démarrage, du plus récent au plus ancien :
  // le travail en cours et à venir reste en haut de l'écran.
  const groupes = useMemo(() => {
    const map = new Map();
    for (const p of phases) {
      const cle = (p.date_debut || p.date_fin || '').slice(0, 7) || 'sans-date';
      if (!map.has(cle)) map.set(cle, []);
      map.get(cle).push(p);
    }
    return [...map.entries()].sort(([a], [b]) => {
      if (a === 'sans-date') return 1;
      if (b === 'sans-date') return -1;
      return b.localeCompare(a);
    });
  }, [phases]);

  const jour = aujourdhui();

  return (
    <>
      <div className="filtres" role="group" aria-label="Filtrer les phases">
        <button type="button" className="filtre" aria-pressed={statut === 'tous'} onClick={() => setStatut('tous')}>
          Toutes
        </button>
        {STATUTS_PHASE.map((s) => (
          <button key={s} type="button" className="filtre" aria-pressed={statut === s} onClick={() => setStatut(s)}>
            {phaseStatutMeta(s).label}
          </button>
        ))}
        <button type="button" className="filtre" aria-pressed={aVenirSeulement} onClick={() => setAVenirSeulement((v) => !v)}>
          ⏩ À venir uniquement
        </button>
      </div>

      {groupes.length ? (
        groupes.map(([cle, lot]) => (
          <Section key={cle} titre={cle === 'sans-date' ? 'Sans date' : fmtMoisAn(`${cle}-01`)} compteur={lot.length}>
            <div className="carte carte--padding">
              {lot.map((p) => {
                const pm = phaseStatutMeta(p.statut);
                const retard = p.statut !== 'terminee' && p.date_fin && joursEntre(jour, p.date_fin) < 0;
                return (
                  <button
                    key={p.id}
                    className="phase"
                    onClick={() => onOuvrirChantier(p.chantier_id)}
                    style={{ width: '100%', background: 'none', border: 'none', borderBottom: '1px solid var(--bordure)', textAlign: 'left', cursor: 'pointer' }}
                  >
                    <span className="phase__pastille" style={{ background: pm.color }} />
                    <span className="phase__corps">
                      <span className="rangee">
                        <span className="gras">{p.chantier?.reference || '—'}</span>
                        <span className="muet petit">· {p.nom}</span>
                        {p.type_phase && <span className="puce">{TYPE_PHASE_META[p.type_phase].label}</span>}
                      </span>
                      <span className="rangee petit muet" style={{ marginTop: 4 }}>
                        <span>
                          🗓 {fmtDate(p.date_debut)} → {fmtDate(p.date_fin)}
                        </span>
                        {p.date_debut && <span>· {relatif(p.date_debut)}</span>}
                      </span>
                    </span>
                    <span style={{ flexShrink: 0, textAlign: 'right' }}>
                      <Badge meta={pm} />
                      {retard && (
                        <span className="petit" style={{ display: 'block', color: 'var(--rouge)', marginTop: 3 }}>
                          en retard
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </Section>
        ))
      ) : (
        <Vide
          icone="🗓"
          titre="Aucune phase planifiée"
          texte={
            aVenirSeulement
              ? 'Aucune phase à venir : désactivez « À venir uniquement » pour voir l’historique.'
              : 'Aucune phase ne correspond au filtre.'
          }
        />
      )}
    </>
  );
}
