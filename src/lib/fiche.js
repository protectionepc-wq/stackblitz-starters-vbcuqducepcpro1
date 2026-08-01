import { fmtDate, fmtTaille } from './format';
import {
  CHECKLIST_ITEMS,
  graviteMeta,
  phaseStatutMeta,
  photoCatMeta,
  statutMeta,
  TYPE_PHASE_META,
} from './schema';
import { avancementChecklist } from './selecteurs';

const SEP = '─'.repeat(38);

/** Fiche chantier en texte brut (partage SMS / WhatsApp / e-mail). */
export function ficheTexte({ chantier, phases, notes, photos, documents }) {
  const check = avancementChecklist(chantier);
  const l = [];
  l.push('EPC PRO — FICHE CHANTIER', SEP);
  l.push(`Éditée le ${fmtDate(new Date())}`, '');
  l.push(`Référence  : ${chantier.reference || '—'}`);
  l.push(`Client     : ${chantier.client || '—'}`);
  l.push(`Adresse    : ${chantier.adresse || '—'}`);
  l.push(`Période    : ${fmtDate(chantier.date_debut)} → ${fmtDate(chantier.date_fin)}`);
  l.push(`Responsable: ${chantier.responsable || '—'}`);
  l.push(`Statut     : ${statutMeta(chantier.statut).label}`);
  l.push(`Gravité    : ${graviteMeta(chantier.gravite).label}`);

  l.push('', SEP, `CHECKLIST SÉCURITÉ (${check.faits}/${check.total})`, SEP);
  for (const item of CHECKLIST_ITEMS) {
    l.push(`${chantier.checklist[item.key] ? '[x]' : '[ ]'} ${item.label}`);
  }

  if (chantier.remarques_securite) l.push('', 'Remarques sécurité :', chantier.remarques_securite);
  if (chantier.reserves) l.push('', 'Réserves :', chantier.reserves);
  if (chantier.action_corrective_necessaire) {
    l.push('', '⚠ ACTION CORRECTIVE NÉCESSAIRE', chantier.action_corrective_demandee || '(à préciser)');
  }

  if (phases.length) {
    l.push('', SEP, `PHASES (${phases.length})`, SEP);
    for (const p of phases) {
      const type = p.type_phase ? ` [${TYPE_PHASE_META[p.type_phase].label}]` : '';
      l.push(`• ${p.nom}${type} — ${phaseStatutMeta(p.statut).label}`);
      l.push(`  ${fmtDate(p.date_debut)} → ${fmtDate(p.date_fin)}`);
      if (p.description) l.push(`  ${p.description}`);
    }
  }

  if (notes.length) {
    l.push('', SEP, `NOTES (${notes.length})`, SEP);
    for (const n of notes) l.push(`• ${fmtDate(n.created_at)} — ${n.contenu}`);
  }

  const parCat = photos.reduce((acc, p) => {
    acc[p.categorie] = (acc[p.categorie] || 0) + 1;
    return acc;
  }, {});
  l.push('', SEP);
  l.push(
    `Photos : ${photos.length}` +
      (photos.length
        ? ` (${Object.entries(parCat)
            .map(([c, n]) => `${photoCatMeta(c).label} ${n}`)
            .join(', ')})`
        : ''),
  );
  l.push(`Documents : ${documents.length}`);
  if (documents.length) {
    for (const d of documents) l.push(`• ${d.nom} (${fmtTaille(d.taille)})`);
  }
  l.push('', 'EPC PRO — SIRET 83395595800016');
  return l.join('\n');
}

const echapper = (s) =>
  (s ?? '')
    .toString()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Fiche chantier en HTML, destinée à l'impression / export PDF du navigateur. */
export function ficheHtml({ chantier, phases, notes, photos, documents }) {
  const check = avancementChecklist(chantier);
  const meta = statutMeta(chantier.statut);
  const ligne = (label, valeur) =>
    `<tr><th>${echapper(label)}</th><td>${echapper(valeur || '—')}</td></tr>`;

  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8" />
<title>EPC Pro — ${echapper(chantier.reference)}</title>
<style>
  @page { margin: 14mm; }
  body { font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a; font-size: 12px; }
  h1 { font-size: 19px; margin: 0; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .6px; color: #64748b;
       border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin: 18px 0 8px; }
  .entete { display: flex; justify-content: space-between; align-items: flex-start;
            border-bottom: 3px solid #c45000; padding-bottom: 10px; }
  .badge { display: inline-block; border-radius: 999px; padding: 3px 10px; font-weight: 700;
           background: ${meta.bg}; color: ${meta.color}; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; color: #64748b; font-weight: 600; width: 130px; padding: 4px 0; vertical-align: top; }
  td { padding: 4px 0; }
  ul { margin: 4px 0; padding-left: 18px; }
  li { margin-bottom: 3px; }
  .grille { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 18px; }
  .encadre { border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px; margin-top: 6px; white-space: pre-wrap; }
  .alerte { border: 1px solid #fecaca; background: #fef2f2; color: #b91c1c; }
  .pied { margin-top: 22px; border-top: 1px solid #e2e8f0; padding-top: 8px; color: #94a3b8; font-size: 10px;
          display: flex; justify-content: space-between; }
  .vignettes { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
  .vignettes img { width: 100%; height: 90px; object-fit: cover; border-radius: 6px; border: 1px solid #e2e8f0; }
</style></head>
<body>
  <div class="entete">
    <div>
      <h1>${echapper(chantier.reference || 'Chantier')}</h1>
      <div style="color:#64748b">${echapper(chantier.client)}</div>
    </div>
    <div style="text-align:right">
      <span class="badge">${echapper(meta.label)}</span>
      <div style="color:#94a3b8;margin-top:4px">Éditée le ${fmtDate(new Date())}</div>
    </div>
  </div>

  <h2>Informations</h2>
  <table>
    ${ligne('Adresse', chantier.adresse)}
    ${ligne('Période', `${fmtDate(chantier.date_debut)} → ${fmtDate(chantier.date_fin)}`)}
    ${ligne('Responsable', chantier.responsable)}
    ${ligne('Gravité', graviteMeta(chantier.gravite).label)}
    ${ligne('Coordonnées', chantier.lat && chantier.lng ? `${chantier.lat}, ${chantier.lng}` : '')}
  </table>

  <h2>Checklist sécurité — ${check.faits}/${check.total} (${check.pct} %)</h2>
  <div class="grille">
    ${CHECKLIST_ITEMS.map(
      (i) =>
        `<div>${chantier.checklist[i.key] ? '☑' : '☐'} ${echapper(i.label)} <span style="color:#94a3b8">· ${echapper(i.groupe)}</span></div>`,
    ).join('')}
  </div>

  ${chantier.remarques_securite ? `<h2>Remarques sécurité</h2><div class="encadre">${echapper(chantier.remarques_securite)}</div>` : ''}
  ${chantier.reserves ? `<h2>Réserves</h2><div class="encadre">${echapper(chantier.reserves)}</div>` : ''}
  ${
    chantier.action_corrective_necessaire
      ? `<h2>Action corrective</h2><div class="encadre alerte">${echapper(chantier.action_corrective_demandee || 'Action corrective à définir.')}</div>`
      : ''
  }

  ${
    phases.length
      ? `<h2>Phases (${phases.length})</h2><ul>${phases
          .map(
            (p) =>
              `<li><b>${echapper(p.nom)}</b>${p.type_phase ? ` — ${echapper(TYPE_PHASE_META[p.type_phase].label)}` : ''} · ${echapper(
                phaseStatutMeta(p.statut).label,
              )} · ${fmtDate(p.date_debut)} → ${fmtDate(p.date_fin)}${p.description ? `<br/><span style="color:#64748b">${echapper(p.description)}</span>` : ''}</li>`,
          )
          .join('')}</ul>`
      : ''
  }

  ${
    notes.length
      ? `<h2>Notes (${notes.length})</h2><ul>${notes
          .map((n) => `<li>${fmtDate(n.created_at)} — ${echapper(n.contenu)}</li>`)
          .join('')}</ul>`
      : ''
  }

  ${
    documents.length
      ? `<h2>Documents (${documents.length})</h2><ul>${documents
          .map((d) => `<li>${echapper(d.nom)} · ${fmtTaille(d.taille)}</li>`)
          .join('')}</ul>`
      : ''
  }

  ${
    photos.length
      ? `<h2>Photos (${photos.length})</h2><div class="vignettes">${photos
          .slice(0, 12)
          .map((p) => `<img src="${echapper(p.url)}" alt="${echapper(photoCatMeta(p.categorie).label)}" />`)
          .join('')}</div>`
      : ''
  }

  <div class="pied">
    <span>EPC Pro — SIRET 83395595800016</span>
    <span>${echapper(chantier.reference)}</span>
  </div>
</body></html>`;
}

/** Ouvre la fiche dans un onglet dédié et déclenche l'impression (→ PDF). */
export function imprimerFiche(dossier) {
  const html = ficheHtml(dossier);
  const fenetre = window.open('', '_blank');
  if (!fenetre) return false;
  fenetre.document.write(html);
  fenetre.document.close();
  fenetre.focus();
  // Laisse le temps aux images distantes de se charger avant la boîte d'impression.
  setTimeout(() => fenetre.print(), 700);
  return true;
}

/** Lien Google Maps (itinéraire ou point). */
export function lienMaps(chantier) {
  if (chantier.lat && chantier.lng) {
    return `https://www.google.com/maps/search/?api=1&query=${chantier.lat},${chantier.lng}`;
  }
  if (chantier.adresse) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(chantier.adresse)}`;
  }
  return null;
}

/** Lien de création d'événement Google Agenda pour une phase. */
export function lienAgenda(chantier, phase) {
  const compact = (d) => (d ? d.replace(/-/g, '') : '');
  const debut = compact(phase.date_debut || chantier.date_debut);
  if (!debut) return null;
  const finBrute = phase.date_fin || phase.date_debut || chantier.date_fin || phase.date_debut;
  // Google Agenda attend une date de fin exclusive pour les événements « journée entière ».
  const finExclusive = new Date(finBrute);
  finExclusive.setDate(finExclusive.getDate() + 1);
  const fin = compact(finExclusive.toISOString().slice(0, 10));
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `[EPC Pro] ${chantier.reference} — ${phase.nom}`,
    dates: `${debut}/${fin}`,
    details: `Chantier : ${chantier.reference}\nClient : ${chantier.client}`,
    location: chantier.adresse || '',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
