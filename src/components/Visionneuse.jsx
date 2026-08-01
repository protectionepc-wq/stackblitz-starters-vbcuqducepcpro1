import { useEffect, useState } from 'react';
import { fmtDateHeure } from '../lib/format';
import { photoCatMeta } from '../lib/schema';

/** Visionneuse plein écran avec navigation clavier et tactile. */
export default function Visionneuse({ photos, index, onIndex, onFermer, legende }) {
  const [erreur, setErreur] = useState(false);
  const photo = photos[index];

  useEffect(() => setErreur(false), [index]);

  useEffect(() => {
    const surTouche = (e) => {
      if (e.key === 'Escape') onFermer();
      if (e.key === 'ArrowRight') onIndex((index + 1) % photos.length);
      if (e.key === 'ArrowLeft') onIndex((index - 1 + photos.length) % photos.length);
    };
    document.addEventListener('keydown', surTouche);
    return () => document.removeEventListener('keydown', surTouche);
  }, [index, photos.length, onIndex, onFermer]);

  if (!photo) return null;
  const cat = photoCatMeta(photo.categorie);

  return (
    <div className="visionneuse">
      <div className="visionneuse__barre">
        <button className="btn btn--petit btn--fantome" onClick={onFermer}>
          ✕ Fermer
        </button>
        <span style={{ opacity: 0.85 }}>
          {index + 1} / {photos.length} · {cat.label}
          {legende ? ` · ${legende}` : ''}
        </span>
        <a className="btn btn--petit btn--fantome pousse" href={photo.url} target="_blank" rel="noreferrer">
          ↗ Ouvrir
        </a>
      </div>

      <div className="visionneuse__image">
        {erreur ? (
          <div style={{ color: '#cbd5e1', textAlign: 'center', maxWidth: 340 }}>
            <div style={{ fontSize: 34, marginBottom: 8 }}>🔒</div>
            <div className="gras">Image indisponible</div>
            <div className="petit" style={{ marginTop: 6 }}>
              Le lien signé du stockage a expiré ou n'est pas joignable. Ré-importez une sauvegarde à jour
              pour rafraîchir les liens.
            </div>
          </div>
        ) : (
          <img src={photo.url} alt={photo.storage_path || 'Photo de chantier'} onError={() => setErreur(true)} />
        )}
      </div>

      <div className="visionneuse__barre" style={{ justifyContent: 'space-between' }}>
        <button className="btn btn--petit btn--fantome" onClick={() => onIndex((index - 1 + photos.length) % photos.length)}>
          ← Précédente
        </button>
        <span className="petit" style={{ opacity: 0.7 }}>{fmtDateHeure(photo.created_at)}</span>
        <button className="btn btn--petit btn--fantome" onClick={() => onIndex((index + 1) % photos.length)}>
          Suivante →
        </button>
      </div>
    </div>
  );
}
