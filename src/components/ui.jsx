import { useEffect } from 'react';

export function Badge({ meta, children, style }) {
  return (
    <span className="badge" style={{ background: meta?.bg || '#f1f5f9', color: meta?.color || '#334155', ...style }}>
      {children ?? meta?.label}
    </span>
  );
}

export function Jauge({ pct, couleur = 'var(--orange)', legende, valeur }) {
  return (
    <div>
      {(legende || valeur) && (
        <div className="jauge-legende">
          <span>{legende}</span>
          <span className="gras">{valeur}</span>
        </div>
      )}
      <div className="jauge">
        <div className="jauge__barre" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: couleur }} />
      </div>
    </div>
  );
}

export function Kpi({ valeur, label, pied, couleur, onClick }) {
  const Balise = onClick ? 'button' : 'div';
  return (
    <Balise className="kpi" onClick={onClick} type={onClick ? 'button' : undefined}>
      <div className="kpi__valeur" style={{ color: couleur }}>
        {valeur}
      </div>
      <div className="kpi__label">{label}</div>
      {pied && <div className="kpi__pied">{pied}</div>}
    </Balise>
  );
}

export function Vide({ icone = '📭', titre, texte, action }) {
  return (
    <div className="vide">
      <div className="vide__icone">{icone}</div>
      <div className="gras">{titre}</div>
      {texte && <div className="petit" style={{ marginTop: 4 }}>{texte}</div>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  );
}

export function Modale({ titre, onFermer, children, pied }) {
  useEffect(() => {
    const surTouche = (e) => e.key === 'Escape' && onFermer();
    document.addEventListener('keydown', surTouche);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', surTouche);
      document.body.style.overflow = overflow;
    };
  }, [onFermer]);

  return (
    <div className="voile" onClick={onFermer} role="presentation">
      <div className="modale" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={titre}>
        <div className="modale__entete">
          <div className="modale__titre">{titre}</div>
          <button className="btn btn--petit" onClick={onFermer} aria-label="Fermer">
            ✕
          </button>
        </div>
        {children}
        {pied && <div className="rangee" style={{ marginTop: 16 }}>{pied}</div>}
      </div>
    </div>
  );
}

export function Champ({ label, children }) {
  return (
    <label className="champ">
      <span className="champ__label">{label}</span>
      {children}
    </label>
  );
}

export function Paire({ label, children }) {
  return (
    <div className="paire">
      <span className="paire__label">{label}</span>
      <span className="paire__valeur">{children ?? '—'}</span>
    </div>
  );
}

export function Filtres({ options, valeur, onChange }) {
  return (
    <div className="filtres" role="group">
      {options.map((o) => (
        <button
          key={o.valeur}
          type="button"
          className="filtre"
          aria-pressed={valeur === o.valeur}
          onClick={() => onChange(o.valeur)}
        >
          {o.label}
          {o.nb !== undefined && ` (${o.nb})`}
        </button>
      ))}
    </div>
  );
}

export function Section({ titre, compteur, action, children }) {
  return (
    <section className="section">
      {(titre || action) && (
        <div className="section__titre">
          <span>{titre}</span>
          {compteur !== undefined && <span className="compteur">{compteur}</span>}
          {action && <span className="pousse">{action}</span>}
        </div>
      )}
      {children}
    </section>
  );
}
