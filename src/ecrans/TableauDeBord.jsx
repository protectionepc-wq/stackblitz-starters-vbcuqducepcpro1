import { useMemo } from 'react';
import { fmtDate, fmtDateCourte, relatif } from '../lib/format';
import { STATUTS_CHANTIER, statutMeta } from '../lib/schema';
import { activiteParMois, avancementChecklist, statistiques } from '../lib/selecteurs';
import { Badge, Jauge, Kpi, Section, Vide } from '../components/ui';

const MOIS_COURT = new Intl.DateTimeFormat('fr-FR', { month: 'short' });

function LigneChantier({ chantier, info, onOuvrir }) {
  const meta = statutMeta(chantier.statut);
  return (
    <button
      className="paire"
      onClick={() => onOuvrir(chantier.id)}
      style={{ width: '100%', background: 'none', border: 'none', borderBottom: '1px solid var(--bordure)', textAlign: 'left', cursor: 'pointer' }}
    >
      <span style={{ minWidth: 0 }}>
        <span className="gras">{chantier.reference || 'Sans référence'}</span>
        <span className="petit muet" style={{ display: 'block' }}>
          {chantier.client || '—'}
        </span>
      </span>
      <span style={{ textAlign: 'right', flexShrink: 0 }}>
        <Badge meta={meta}>{meta.label}</Badge>
        <span className="petit muet" style={{ display: 'block', marginTop: 3 }}>
          {info}
        </span>
      </span>
    </button>
  );
}

export default function TableauDeBord({ donnees, onOuvrirChantier, onAllerA }) {
  const stats = useMemo(() => statistiques(donnees), [donnees]);
  const mois = useMemo(
    () => activiteParMois(donnees.chantiers.filter((c) => !c.archived_at)),
    [donnees.chantiers],
  );
  const maxMois = Math.max(1, ...mois.map((m) => m.nb));

  const enCours = useMemo(
    () =>
      donnees.chantiers
        .filter((c) => !c.archived_at && c.statut === 'en_cours')
        .sort((a, b) => (a.date_fin || '9999').localeCompare(b.date_fin || '9999')),
    [donnees.chantiers],
  );

  if (!donnees.chantiers.length) {
    return (
      <Vide
        icone="🏗"
        titre="Aucun chantier"
        texte="Créez un chantier ou importez une sauvegarde depuis les réglages."
        action={
          <button className="btn btn--principal" onClick={() => onAllerA('reglages')}>
            Ouvrir les réglages
          </button>
        }
      />
    );
  }

  return (
    <>
      <Section titre="Vue d'ensemble">
        <div className="grille grille--kpi">
          <Kpi valeur={stats.total} label="Chantiers actifs" pied={stats.archives ? `${stats.archives} archivé(s)` : 'Aucun archivé'} onClick={() => onAllerA('chantiers')} />
          <Kpi valeur={stats.parStatut.en_cours || 0} label="En cours" couleur="var(--ambre)" pied={`${stats.phasesEnCours} phase(s) en cours`} onClick={() => onAllerA('chantiers')} />
          <Kpi valeur={stats.parStatut.termine || 0} label="Terminés" couleur="var(--vert)" pied={`${stats.parStatut.a_preparer || 0} à préparer`} />
          <Kpi valeur={stats.enRetard.length} label="En retard" couleur={stats.enRetard.length ? 'var(--rouge)' : 'var(--gris)'} pied="Date de fin dépassée" />
        </div>
      </Section>

      <Section titre="Répartition">
        <div className="carte carte--padding">
          <div className="repartition" role="img" aria-label="Répartition des chantiers par statut">
            {STATUTS_CHANTIER.map((s) => {
              const nb = stats.parStatut[s] || 0;
              if (!nb) return null;
              return (
                <div
                  key={s}
                  style={{ width: `${(nb / Math.max(1, stats.total)) * 100}%`, background: statutMeta(s).color }}
                  title={`${statutMeta(s).label} : ${nb}`}
                />
              );
            })}
          </div>
          <div className="rangee" style={{ marginTop: 10 }}>
            {STATUTS_CHANTIER.map((s) => (
              <span key={s} className="puce">
                <span style={{ width: 9, height: 9, borderRadius: 99, background: statutMeta(s).color, display: 'inline-block' }} />
                {statutMeta(s).label} · <b>{stats.parStatut[s] || 0}</b>
              </span>
            ))}
          </div>
        </div>
      </Section>

      <Section titre="Activité (8 derniers mois)">
        <div className="carte carte--padding">
          <div className="histogramme">
            {mois.map((m) => (
              <div key={m.cle} className="histogramme__col">
                <span className="petit gras">{m.nb || ''}</span>
                <div className="histogramme__barre" style={{ height: `${(m.nb / maxMois) * 100}%` }} title={`${m.nb} chantier(s)`} />
                <span className="histogramme__label">{MOIS_COURT.format(m.date)}</span>
              </div>
            ))}
          </div>
        </div>
      </Section>

      {stats.enRetard.length > 0 && (
        <Section titre="À traiter en priorité" compteur={stats.enRetard.length}>
          <div className="carte carte--padding">
            {stats.enRetard.slice(0, 5).map((c) => (
              <LigneChantier key={c.id} chantier={c} info={`fin ${relatif(c.date_fin)}`} onOuvrir={onOuvrirChantier} />
            ))}
          </div>
        </Section>
      )}

      <Section titre="Chantiers en cours" compteur={enCours.length}>
        <div className="carte carte--padding">
          {enCours.length ? (
            enCours.slice(0, 6).map((c) => {
              const check = avancementChecklist(c);
              return (
                <div key={c.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--bordure)' }}>
                  <LigneChantier chantier={c} info={c.date_fin ? `fin ${fmtDateCourte(c.date_fin)}` : 'sans échéance'} onOuvrir={onOuvrirChantier} />
                  <div style={{ marginTop: 6 }}>
                    <Jauge pct={check.pct} valeur={`${check.faits}/${check.total}`} legende="Checklist sécurité" couleur={check.pct === 100 ? 'var(--vert)' : 'var(--orange)'} />
                  </div>
                </div>
              );
            })
          ) : (
            <p className="muet petit">Aucun chantier en cours.</p>
          )}
        </div>
      </Section>

      <Section titre="Prochains démarrages" compteur={stats.aVenir.length}>
        <div className="carte carte--padding">
          {stats.aVenir.length ? (
            stats.aVenir.slice(0, 5).map((c) => (
              <LigneChantier key={c.id} chantier={c} info={`${fmtDate(c.date_debut)} · ${relatif(c.date_debut)}`} onOuvrir={onOuvrirChantier} />
            ))
          ) : (
            <p className="muet petit">Aucun démarrage planifié.</p>
          )}
        </div>
      </Section>

      <Section titre="Sécurité">
        <div className="grille grille--kpi">
          <Kpi valeur={stats.checklistsIncompletes.length} label="Checklists incomplètes" couleur={stats.checklistsIncompletes.length ? 'var(--ambre)' : 'var(--vert)'} pied="Chantiers démarrés ou livrés" />
          <Kpi valeur={stats.aSurveiller.length} label="Points à surveiller" pied="Réserves, gravité ou action corrective" />
          <Kpi valeur={stats.photos} label="Photos" pied={`${stats.documents} document(s)`} onClick={() => onAllerA('photos')} />
          <Kpi valeur={stats.phases} label="Phases planifiées" pied={`${stats.notes} note(s)`} onClick={() => onAllerA('planning')} />
        </div>
      </Section>
    </>
  );
}
