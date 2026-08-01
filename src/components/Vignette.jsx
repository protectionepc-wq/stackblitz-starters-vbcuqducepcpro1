import { useState } from 'react';
import { photoCatMeta } from '../lib/schema';

export default function Vignette({ photo, onClick, montrerCategorie = true }) {
  const [erreur, setErreur] = useState(false);
  const cat = photoCatMeta(photo.categorie);

  return (
    <button className="vignette" onClick={onClick} title={photo.storage_path}>
      {erreur ? (
        <div className="vignette__erreur">
          <div>
            <div style={{ fontSize: 20 }}>🔒</div>
            lien expiré
          </div>
        </div>
      ) : (
        <img src={photo.url} alt={cat.label} loading="lazy" onError={() => setErreur(true)} />
      )}
      {montrerCategorie && (
        <span className="vignette__cat" style={{ background: cat.color }}>
          {cat.label}
        </span>
      )}
    </button>
  );
}
