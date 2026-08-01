import { useMemo, useState } from 'react';
import Vignette from '../components/Vignette';
import Visionneuse from '../components/Visionneuse';
import { Section, Vide } from '../components/ui';
import { fmtDate } from '../lib/format';
import { CATEGORIES_PHOTO, photoCatMeta } from '../lib/schema';

export default function Galerie({ donnees, onOuvrirChantier }) {
  const [categorie, setCategorie] = useState('toutes');
  const [chantierId, setChantierId] = useState('tous');
  const [index, setIndex] = useState(null);

  const chantiers = useMemo(
    () => new Map(donnees.chantiers.map((c) => [c.id, c])),
    [donnees.chantiers],
  );

  const photos = useMemo(
    () =>
      donnees.chantier_photos
        .filter((p) => (categorie === 'toutes' || p.categorie === categorie) && (chantierId === 'tous' || p.chantier_id === chantierId))
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at)),
    [donnees.chantier_photos, categorie, chantierId],
  );

  // Groupement par chantier pour garder le contexte de chaque photo.
  const groupes = useMemo(() => {
    const map = new Map();
    for (const p of photos) {
      if (!map.has(p.chantier_id)) map.set(p.chantier_id, []);
      map.get(p.chantier_id).push(p);
    }
    return [...map.entries()];
  }, [photos]);

  const avecPhotos = useMemo(() => {
    const ids = new Set(donnees.chantier_photos.map((p) => p.chantier_id));
    return donnees.chantiers.filter((c) => ids.has(c.id));
  }, [donnees]);

  return (
    <>
      <div className="barre-outils">
        <select className="saisie" style={{ width: 'auto' }} value={chantierId} onChange={(e) => setChantierId(e.target.value)} aria-label="Chantier">
          <option value="tous">Tous les chantiers ({avecPhotos.length})</option>
          {avecPhotos.map((c) => (
            <option key={c.id} value={c.id}>
              {c.reference} — {c.client}
            </option>
          ))}
        </select>
        <span className="puce">{photos.length} photo(s)</span>
      </div>

      <div className="filtres" role="group" aria-label="Filtrer par catégorie">
        <button type="button" className="filtre" aria-pressed={categorie === 'toutes'} onClick={() => setCategorie('toutes')}>
          Toutes
        </button>
        {CATEGORIES_PHOTO.map((c) => (
          <button key={c} type="button" className="filtre" aria-pressed={categorie === c} onClick={() => setCategorie(c)}>
            {photoCatMeta(c).label} ({donnees.chantier_photos.filter((p) => p.categorie === c).length})
          </button>
        ))}
      </div>

      {groupes.length ? (
        groupes.map(([id, lot]) => {
          const c = chantiers.get(id);
          return (
            <Section
              key={id}
              titre={c?.reference || 'Chantier supprimé'}
              compteur={lot.length}
              action={
                c && (
                  <button className="btn btn--petit" onClick={() => onOuvrirChantier(c.id)}>
                    Ouvrir →
                  </button>
                )
              }
            >
              <div className="petit muet" style={{ marginTop: -6, marginBottom: 8 }}>
                {c?.client} · {fmtDate(lot[0].created_at)}
              </div>
              <div className="grille grille--photos">
                {lot.map((p) => (
                  <Vignette key={p.id} photo={p} onClick={() => setIndex(photos.indexOf(p))} />
                ))}
              </div>
            </Section>
          );
        })
      ) : (
        <Vide icone="📷" titre="Aucune photo" texte="Modifiez les filtres ou ajoutez des photos depuis un chantier." />
      )}

      {index !== null && (
        <Visionneuse
          photos={photos}
          index={index}
          onIndex={setIndex}
          onFermer={() => setIndex(null)}
          legende={chantiers.get(photos[index]?.chantier_id)?.reference}
        />
      )}
    </>
  );
}
