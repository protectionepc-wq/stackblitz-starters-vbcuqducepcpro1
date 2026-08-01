import { useMemo, useRef, useState } from 'react';
import FormulaireChantier from '../components/FormulaireChantier';
import Vignette from '../components/Vignette';
import Visionneuse from '../components/Visionneuse';
import { Badge, Champ, Jauge, Modale, Paire, Section, Vide } from '../components/ui';
import { fmtDate, fmtDateHeure, fmtTaille, relatif } from '../lib/format';
import { ficheTexte, imprimerFiche, lienAgenda, lienMaps } from '../lib/fiche';
import {
  CATEGORIES_PHOTO,
  CHECKLIST_GROUPES,
  CHECKLIST_ITEMS,
  GRAVITES,
  GRAVITE_META,
  STATUTS_CHANTIER,
  STATUTS_PHASE,
  TYPES_PHASE,
  TYPE_PHASE_META,
  graviteMeta,
  phaseStatutMeta,
  photoCatMeta,
  statutMeta,
} from '../lib/schema';
import { avancementChecklist, avancementPhases, dossierChantier } from '../lib/selecteurs';

const ONGLETS = [
  { cle: 'infos', label: 'Infos' },
  { cle: 'securite', label: 'Sécurité' },
  { cle: 'phases', label: 'Phases' },
  { cle: 'photos', label: 'Photos' },
  { cle: 'notes', label: 'Notes' },
  { cle: 'documents', label: 'Documents' },
];

function FormulairePhase({ initial, onValider, onFermer }) {
  const [v, setV] = useState({
    nom: initial?.nom || '',
    description: initial?.description || '',
    date_debut: initial?.date_debut || '',
    date_fin: initial?.date_fin || '',
    statut: initial?.statut || 'a_faire',
    type_phase: initial?.type_phase || '',
  });
  const set = (cle) => (e) => setV((x) => ({ ...x, [cle]: e.target.value }));

  return (
    <Modale
      titre={initial ? 'Modifier la phase' : 'Nouvelle phase'}
      onFermer={onFermer}
      pied={
        <>
          <button
            className="btn btn--principal"
            disabled={!v.nom.trim()}
            onClick={() =>
              onValider({
                ...v,
                nom: v.nom.trim(),
                description: v.description.trim() || null,
                date_debut: v.date_debut || null,
                date_fin: v.date_fin || null,
                type_phase: v.type_phase || null,
              })
            }
          >
            💾 Enregistrer
          </button>
          <button className="btn" onClick={onFermer}>
            Annuler
          </button>
        </>
      }
    >
      <Champ label="Nom de la phase *">
        <input className="saisie" value={v.nom} onChange={set('nom')} placeholder="Ex. Pose des filets" />
      </Champ>
      <div className="ligne-champs">
        <Champ label="Type">
          <select className="saisie" value={v.type_phase} onChange={set('type_phase')}>
            <option value="">Non précisé</option>
            {TYPES_PHASE.map((t) => (
              <option key={t} value={t}>
                {TYPE_PHASE_META[t].label}
              </option>
            ))}
          </select>
        </Champ>
        <Champ label="Statut">
          <select className="saisie" value={v.statut} onChange={set('statut')}>
            {STATUTS_PHASE.map((s) => (
              <option key={s} value={s}>
                {phaseStatutMeta(s).label}
              </option>
            ))}
          </select>
        </Champ>
      </div>
      <div className="ligne-champs">
        <Champ label="Début">
          <input type="date" className="saisie" value={v.date_debut} onChange={set('date_debut')} />
        </Champ>
        <Champ label="Fin">
          <input type="date" className="saisie" value={v.date_fin} onChange={set('date_fin')} />
        </Champ>
      </div>
      <Champ label="Description">
        <textarea className="saisie" value={v.description} onChange={set('description')} />
      </Champ>
    </Modale>
  );
}

function PartageTexte({ texte, onFermer }) {
  const [copie, setCopie] = useState(false);
  const ref = useRef(null);

  const copier = async () => {
    try {
      await navigator.clipboard.writeText(texte);
    } catch {
      ref.current?.select();
      document.execCommand?.('copy');
    }
    setCopie(true);
    setTimeout(() => setCopie(false), 2500);
  };

  const partager = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'EPC Pro — fiche chantier', text: texte });
        return;
      } catch (e) {
        if (e?.name === 'AbortError') return;
      }
    }
    copier();
  };

  return (
    <Modale
      titre="Partager la fiche"
      onFermer={onFermer}
      pied={
        <>
          <button className="btn btn--principal" onClick={partager}>
            📤 Partager
          </button>
          <button className="btn" onClick={copier}>
            {copie ? '✅ Copié' : '📋 Copier'}
          </button>
        </>
      }
    >
      <textarea
        ref={ref}
        className="saisie"
        readOnly
        value={texte}
        onFocus={(e) => e.target.select()}
        style={{ minHeight: 320, fontFamily: 'ui-monospace, Menlo, Consolas, monospace', fontSize: 12.5, lineHeight: 1.6 }}
      />
    </Modale>
  );
}

export default function DetailChantier({ donnees, actions, chantierId, onRetour }) {
  const [onglet, setOnglet] = useState('infos');
  const [edition, setEdition] = useState(false);
  const [phaseEditee, setPhaseEditee] = useState(null);
  const [nouvellePhase, setNouvellePhase] = useState(false);
  const [partage, setPartage] = useState(false);
  const [nouvelleNote, setNouvelleNote] = useState('');
  const [photoIndex, setPhotoIndex] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [urlPhoto, setUrlPhoto] = useState('');
  const [catPhoto, setCatPhoto] = useState('pendant');

  const dossier = useMemo(() => dossierChantier(donnees, chantierId), [donnees, chantierId]);

  if (!dossier) {
    return (
      <Vide
        icone="❓"
        titre="Chantier introuvable"
        texte="Il a peut-être été supprimé."
        action={
          <button className="btn btn--principal" onClick={onRetour}>
            ← Retour à la liste
          </button>
        }
      />
    );
  }

  const { chantier, phases, notes, photos, documents } = dossier;
  const meta = statutMeta(chantier.statut);
  const check = avancementChecklist(chantier);
  const avPhases = avancementPhases(phases);
  const maps = lienMaps(chantier);

  const majChamp = (cle) => (e) => actions.majChantier(chantier.id, { [cle]: e.target.value });

  return (
    <>
      <div className="detail__entete">
        <button className="btn btn--petit" onClick={onRetour}>
          ← Retour
        </button>
        <div style={{ flex: 1, minWidth: 200 }}>
          <h2 style={{ fontSize: 20 }}>{chantier.reference || 'Sans référence'}</h2>
          <div className="muet petit">{chantier.client || 'Client non renseigné'}</div>
        </div>
        <div className="rangee">
          <Badge meta={meta}>
            {meta.icon} {meta.label}
          </Badge>
          {chantier.archived_at && <Badge>📦 Archivé</Badge>}
        </div>
      </div>

      <div className="rangee" style={{ marginBottom: 14 }}>
        <button className="btn btn--petit" onClick={() => setEdition(true)}>
          ✏️ Modifier
        </button>
        <button className="btn btn--petit" onClick={() => setPartage(true)}>
          📤 Partager
        </button>
        <button className="btn btn--petit" onClick={() => imprimerFiche(dossier) || alert("La fenêtre d'impression a été bloquée par le navigateur.")}>
          🖨 Fiche PDF
        </button>
        {maps && (
          <a className="btn btn--petit" href={maps} target="_blank" rel="noreferrer">
            📍 Itinéraire
          </a>
        )}
        <button className="btn btn--petit" onClick={() => actions.archiverChantier(chantier.id, !chantier.archived_at)}>
          {chantier.archived_at ? '♻️ Désarchiver' : '📦 Archiver'}
        </button>
        <button className="btn btn--petit btn--danger" onClick={() => setConfirmation('supprimer')}>
          🗑 Supprimer
        </button>
      </div>

      <div className="onglets" role="tablist">
        {ONGLETS.map((o) => {
          const compteurs = { phases: phases.length, photos: photos.length, notes: notes.length, documents: documents.length };
          const nb = compteurs[o.cle];
          return (
            <button key={o.cle} role="tab" className="onglet" aria-selected={onglet === o.cle} onClick={() => setOnglet(o.cle)}>
              {o.label}
              {nb !== undefined && nb > 0 ? ` · ${nb}` : ''}
            </button>
          );
        })}
      </div>

      {onglet === 'infos' && (
        <>
          <div className="carte carte--padding" style={{ marginBottom: 14 }}>
            <Paire label="Adresse">{chantier.adresse || '—'}</Paire>
            <Paire label="Début">{fmtDate(chantier.date_debut)}</Paire>
            <Paire label="Fin">
              {fmtDate(chantier.date_fin)}
              {chantier.date_fin && chantier.statut !== 'termine' && (
                <span className="petit muet"> · {relatif(chantier.date_fin)}</span>
              )}
            </Paire>
            <Paire label="Responsable">{chantier.responsable || '—'}</Paire>
            <Paire label="Gravité">
              <Badge meta={graviteMeta(chantier.gravite)} />
            </Paire>
            <Paire label="Créé le">{fmtDateHeure(chantier.created_at)}</Paire>
            <Paire label="Modifié le">{fmtDateHeure(chantier.updated_at)}</Paire>
            <Paire label="Coordonnées">
              {chantier.lat && chantier.lng ? `${chantier.lat.toFixed(5)}, ${chantier.lng.toFixed(5)}` : '—'}
            </Paire>
          </div>

          <div className="carte carte--padding" style={{ marginBottom: 14 }}>
            <div className="champ__label">Statut du chantier</div>
            <div className="rangee">
              {STATUTS_CHANTIER.map((s) => (
                <button
                  key={s}
                  className="filtre"
                  aria-pressed={chantier.statut === s}
                  onClick={() => actions.majChantier(chantier.id, { statut: s })}
                >
                  {statutMeta(s).icon} {statutMeta(s).label}
                </button>
              ))}
            </div>
          </div>

          <div className="carte carte--padding">
            <Jauge pct={check.pct} legende="Checklist sécurité" valeur={`${check.faits}/${check.total}`} couleur={check.pct === 100 ? 'var(--vert)' : 'var(--orange)'} />
            <div style={{ height: 12 }} />
            <Jauge pct={avPhases.pct} legende="Phases terminées" valeur={`${avPhases.faites}/${avPhases.total}`} couleur="var(--indigo)" />
          </div>
        </>
      )}

      {onglet === 'securite' && (
        <>
          <div className="carte carte--padding" style={{ marginBottom: 14 }}>
            <Jauge pct={check.pct} legende="Avancement de la checklist" valeur={`${check.faits}/${check.total} · ${check.pct} %`} couleur={check.pct === 100 ? 'var(--vert)' : 'var(--orange)'} />
          </div>

          {CHECKLIST_GROUPES.map((groupe) => (
            <Section key={groupe} titre={groupe}>
              <div className="carte carte--padding">
                {CHECKLIST_ITEMS.filter((i) => i.groupe === groupe).map((item) => (
                  <button
                    key={item.key}
                    className="check"
                    role="checkbox"
                    aria-checked={!!chantier.checklist[item.key]}
                    onClick={() => actions.basculerChecklist(chantier.id, item.key)}
                  >
                    <span className="check__case">{chantier.checklist[item.key] ? '✓' : ''}</span>
                    <span className="check__label">{item.label}</span>
                  </button>
                ))}
              </div>
            </Section>
          ))}

          <Section titre="Observations">
            <div className="carte carte--padding">
              <Champ label="Remarques sécurité">
                <textarea className="saisie" value={chantier.remarques_securite} onChange={majChamp('remarques_securite')} placeholder="Observations relevées sur site…" />
              </Champ>
              <Champ label="Réserves">
                <textarea className="saisie" value={chantier.reserves} onChange={majChamp('reserves')} placeholder="Réserves émises à la réception…" />
              </Champ>
              <Champ label="Gravité">
                <select className="saisie" value={chantier.gravite} onChange={majChamp('gravite')}>
                  {GRAVITES.map((g) => (
                    <option key={g} value={g}>
                      {GRAVITE_META[g].label}
                    </option>
                  ))}
                </select>
              </Champ>
              <label className="rangee" style={{ marginBottom: 10 }}>
                <input
                  type="checkbox"
                  checked={chantier.action_corrective_necessaire}
                  onChange={(e) => actions.majChantier(chantier.id, { action_corrective_necessaire: e.target.checked })}
                />
                <span className="gras">Action corrective nécessaire</span>
              </label>
              {chantier.action_corrective_necessaire && (
                <Champ label="Action corrective demandée">
                  <textarea className="saisie" value={chantier.action_corrective_demandee} onChange={majChamp('action_corrective_demandee')} />
                </Champ>
              )}
            </div>
          </Section>
        </>
      )}

      {onglet === 'phases' && (
        <Section
          titre="Phases"
          compteur={phases.length}
          action={
            <button className="btn btn--petit btn--principal" onClick={() => setNouvellePhase(true)}>
              + Phase
            </button>
          }
        >
          <div className="carte carte--padding">
            {phases.length ? (
              phases.map((p) => {
                const pm = phaseStatutMeta(p.statut);
                const agenda = lienAgenda(chantier, p);
                return (
                  <div key={p.id} className="phase">
                    <span className="phase__pastille" style={{ background: pm.color }} />
                    <div className="phase__corps">
                      <div className="rangee">
                        <span className="gras">{p.nom}</span>
                        {p.type_phase && (
                          <span className="puce">
                            {TYPE_PHASE_META[p.type_phase].icon} {TYPE_PHASE_META[p.type_phase].label}
                          </span>
                        )}
                        <Badge meta={pm} />
                      </div>
                      <div className="petit muet" style={{ marginTop: 3 }}>
                        {fmtDate(p.date_debut)} → {fmtDate(p.date_fin)}
                      </div>
                      {p.description && <div className="petit" style={{ marginTop: 5 }}>{p.description}</div>}
                      <div className="rangee" style={{ marginTop: 8 }}>
                        <select
                          className="saisie"
                          style={{ width: 'auto', padding: '4px 8px', fontSize: 12.5 }}
                          value={p.statut}
                          onChange={(e) => actions.majPhase(p.id, { statut: e.target.value })}
                        >
                          {STATUTS_PHASE.map((s) => (
                            <option key={s} value={s}>
                              {phaseStatutMeta(s).label}
                            </option>
                          ))}
                        </select>
                        <button className="btn btn--petit" onClick={() => setPhaseEditee(p)}>
                          ✏️
                        </button>
                        {agenda && (
                          <a className="btn btn--petit" href={agenda} target="_blank" rel="noreferrer">
                            🗓 Agenda
                          </a>
                        )}
                        <button className="btn btn--petit btn--danger" onClick={() => actions.supprimerPhase(p.id)}>
                          🗑
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="muet petit">Aucune phase pour ce chantier.</p>
            )}
          </div>
        </Section>
      )}

      {onglet === 'photos' && (
        <>
          <Section titre="Ajouter une photo">
            <div className="carte carte--padding">
              <p className="petit muet" style={{ marginTop: 0 }}>
                Les photos sont référencées par URL (stockage Supabase de l'application d'origine ou tout autre
                lien accessible).
              </p>
              <div className="rangee">
                <input
                  className="saisie"
                  style={{ flex: '1 1 220px', width: 'auto' }}
                  placeholder="https://…"
                  value={urlPhoto}
                  onChange={(e) => setUrlPhoto(e.target.value)}
                />
                <select className="saisie" style={{ width: 'auto' }} value={catPhoto} onChange={(e) => setCatPhoto(e.target.value)}>
                  {CATEGORIES_PHOTO.map((c) => (
                    <option key={c} value={c}>
                      {photoCatMeta(c).label}
                    </option>
                  ))}
                </select>
                <button
                  className="btn btn--principal"
                  disabled={!urlPhoto.trim()}
                  onClick={() => {
                    actions.ajouterPhoto(chantier.id, { url: urlPhoto.trim(), categorie: catPhoto });
                    setUrlPhoto('');
                  }}
                >
                  + Ajouter
                </button>
              </div>
            </div>
          </Section>

          {CATEGORIES_PHOTO.map((cat) => {
            const lot = photos.filter((p) => p.categorie === cat);
            if (!lot.length) return null;
            return (
              <Section key={cat} titre={photoCatMeta(cat).label} compteur={lot.length}>
                <div className="grille grille--photos">
                  {lot.map((p) => (
                    <div key={p.id} style={{ position: 'relative' }}>
                      <Vignette photo={p} onClick={() => setPhotoIndex(photos.indexOf(p))} montrerCategorie={false} />
                      <button
                        className="btn btn--petit btn--danger"
                        style={{ position: 'absolute', top: 6, right: 6, padding: '2px 7px' }}
                        onClick={() => actions.supprimerPhoto(p.id)}
                        aria-label="Supprimer la photo"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </Section>
            );
          })}

          {!photos.length && <Vide icone="📷" titre="Aucune photo" texte="Ajoutez une URL de photo ci-dessus." />}
        </>
      )}

      {onglet === 'notes' && (
        <>
          <Section titre="Nouvelle note">
            <div className="carte carte--padding">
              <textarea
                className="saisie"
                placeholder="Compte rendu, échange client, incident…"
                value={nouvelleNote}
                onChange={(e) => setNouvelleNote(e.target.value)}
              />
              <button
                className="btn btn--principal btn--bloc"
                style={{ marginTop: 10 }}
                disabled={!nouvelleNote.trim()}
                onClick={() => {
                  actions.creerNote(chantier.id, nouvelleNote.trim(), chantier.responsable || null);
                  setNouvelleNote('');
                }}
              >
                + Ajouter la note
              </button>
            </div>
          </Section>

          <Section titre="Historique" compteur={notes.length}>
            {notes.length ? (
              notes.map((n) => (
                <div key={n.id} className="note">
                  <div style={{ whiteSpace: 'pre-wrap' }}>{n.contenu}</div>
                  <div className="note__meta">
                    <span>🕒 {fmtDateHeure(n.created_at)}</span>
                    {n.auteur && <span>👤 {n.auteur}</span>}
                    <button className="btn btn--petit btn--danger pousse" onClick={() => actions.supprimerNote(n.id)}>
                      Supprimer
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="muet petit">Aucune note.</p>
            )}
          </Section>
        </>
      )}

      {onglet === 'documents' && (
        <Section titre="Documents" compteur={documents.length}>
          <div className="carte carte--padding">
            {documents.length ? (
              documents.map((d) => (
                <div key={d.id} className="doc">
                  <span className="doc__icone">{d.mime_type?.includes('pdf') ? '📄' : '📎'}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="gras" style={{ wordBreak: 'break-word' }}>{d.nom}</div>
                    <div className="petit muet">
                      {fmtTaille(d.taille)} · {fmtDate(d.created_at)}
                    </div>
                  </div>
                  {d.url && (
                    <a className="btn btn--petit" href={d.url} target="_blank" rel="noreferrer">
                      Ouvrir
                    </a>
                  )}
                  <button className="btn btn--petit btn--danger" onClick={() => actions.supprimerDocument(d.id)}>
                    🗑
                  </button>
                </div>
              ))
            ) : (
              <p className="muet petit">Aucun document. La sauvegarde ne conserve que les métadonnées des fichiers.</p>
            )}
          </div>
        </Section>
      )}

      {edition && (
        <FormulaireChantier
          initial={chantier}
          onFermer={() => setEdition(false)}
          onValider={(valeurs) => {
            actions.majChantier(chantier.id, valeurs);
            setEdition(false);
          }}
        />
      )}

      {nouvellePhase && (
        <FormulairePhase
          onFermer={() => setNouvellePhase(false)}
          onValider={(valeurs) => {
            actions.creerPhase(chantier.id, valeurs);
            setNouvellePhase(false);
          }}
        />
      )}

      {phaseEditee && (
        <FormulairePhase
          initial={phaseEditee}
          onFermer={() => setPhaseEditee(null)}
          onValider={(valeurs) => {
            actions.majPhase(phaseEditee.id, valeurs);
            setPhaseEditee(null);
          }}
        />
      )}

      {partage && <PartageTexte texte={ficheTexte(dossier)} onFermer={() => setPartage(false)} />}

      {photoIndex !== null && (
        <Visionneuse
          photos={photos}
          index={photoIndex}
          onIndex={setPhotoIndex}
          onFermer={() => setPhotoIndex(null)}
          legende={chantier.reference}
        />
      )}

      {confirmation === 'supprimer' && (
        <Modale
          titre="Supprimer ce chantier ?"
          onFermer={() => setConfirmation(null)}
          pied={
            <>
              <button
                className="btn btn--danger"
                onClick={() => {
                  actions.supprimerChantier(chantier.id);
                  setConfirmation(null);
                  onRetour();
                }}
              >
                Supprimer définitivement
              </button>
              <button className="btn" onClick={() => setConfirmation(null)}>
                Annuler
              </button>
            </>
          }
        >
          <p>
            <b>{chantier.reference}</b> et ses {phases.length} phase(s), {notes.length} note(s), {photos.length} photo(s)
            et {documents.length} document(s) seront supprimés de cet appareil.
          </p>
          <p className="petit muet">
            Pensez à exporter une sauvegarde avant. Pour conserver l'historique, préférez l'archivage.
          </p>
        </Modale>
      )}
    </>
  );
}
