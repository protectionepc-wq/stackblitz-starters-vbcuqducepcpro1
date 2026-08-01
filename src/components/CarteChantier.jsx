import { fmtDateCourte } from '../lib/format';
import { avancementChecklist } from '../lib/selecteurs';
import { statutMeta } from '../lib/schema';
import { Badge, Jauge } from './ui';

export default function CarteChantier({ chantier, phases = [], photos = 0, onOuvrir }) {
  const meta = statutMeta(chantier.statut);
  const check = avancementChecklist(chantier);
  const phasesFaites = phases.filter((p) => p.statut === 'terminee').length;

  return (
    <button className="chantier" style={{ borderLeftColor: meta.color }} onClick={() => onOuvrir(chantier.id)}>
      <div className="chantier__haut">
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="chantier__ref">{chantier.reference || 'Sans référence'}</div>
          <div className="chantier__client">{chantier.client || 'Client non renseigné'}</div>
        </div>
        <Badge meta={meta}>
          {meta.icon} {meta.label}
        </Badge>
      </div>

      {chantier.adresse && (
        <div className="petit muet" style={{ display: 'flex', gap: 6 }}>
          <span>📍</span>
          <span>{chantier.adresse}</span>
        </div>
      )}

      <div className="chantier__meta">
        <span className="puce">
          🗓 {fmtDateCourte(chantier.date_debut)} → {fmtDateCourte(chantier.date_fin)}
        </span>
        {phases.length > 0 && (
          <span className="puce">
            🧱 {phasesFaites}/{phases.length} phases
          </span>
        )}
        {photos > 0 && <span className="puce">📷 {photos}</span>}
        {chantier.action_corrective_necessaire && (
          <span className="puce" style={{ color: 'var(--rouge)', borderColor: '#fecaca' }}>
            ⚠ Action corrective
          </span>
        )}
      </div>

      <Jauge pct={check.pct} legende="Checklist sécurité" valeur={`${check.faits}/${check.total}`} couleur={check.pct === 100 ? 'var(--vert)' : 'var(--orange)'} />
    </button>
  );
}
