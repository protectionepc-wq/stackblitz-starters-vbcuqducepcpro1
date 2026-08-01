import { useState } from 'react';
import { GRAVITES, GRAVITE_META, STATUTS_CHANTIER, STATUT_META } from '../lib/schema';
import { Champ, Modale } from './ui';

const vide = {
  reference: '',
  client: '',
  adresse: '',
  date_debut: '',
  date_fin: '',
  responsable: '',
  statut: 'a_preparer',
  gravite: 'faible',
  lat: '',
  lng: '',
};

export default function FormulaireChantier({ initial, onValider, onFermer }) {
  const [v, setV] = useState({
    ...vide,
    ...(initial || {}),
    date_debut: initial?.date_debut || '',
    date_fin: initial?.date_fin || '',
    lat: initial?.lat ?? '',
    lng: initial?.lng ?? '',
  });
  const [erreur, setErreur] = useState(null);

  const set = (cle) => (e) => setV((x) => ({ ...x, [cle]: e.target.value }));

  const valider = () => {
    if (!v.reference.trim()) return setErreur('La référence du chantier est obligatoire.');
    if (v.date_debut && v.date_fin && v.date_fin < v.date_debut) {
      return setErreur('La date de fin est antérieure à la date de début.');
    }
    const nombre = (x) => (x === '' || x === null ? null : Number(x));
    onValider({
      ...v,
      reference: v.reference.trim(),
      client: v.client.trim(),
      adresse: v.adresse.trim(),
      responsable: v.responsable.trim(),
      date_debut: v.date_debut || null,
      date_fin: v.date_fin || null,
      lat: Number.isFinite(nombre(v.lat)) ? nombre(v.lat) : null,
      lng: Number.isFinite(nombre(v.lng)) ? nombre(v.lng) : null,
    });
  };

  return (
    <Modale
      titre={initial ? 'Modifier le chantier' : 'Nouveau chantier'}
      onFermer={onFermer}
      pied={
        <>
          <button className="btn btn--principal" onClick={valider}>
            💾 Enregistrer
          </button>
          <button className="btn" onClick={onFermer}>
            Annuler
          </button>
        </>
      }
    >
      {erreur && <div className="alerte alerte--erreur">{erreur}</div>}

      <Champ label="Référence *">
        <input className="saisie" value={v.reference} onChange={set('reference')} placeholder="Ex. PRYSMIAN" />
      </Champ>
      <Champ label="Client">
        <input className="saisie" value={v.client} onChange={set('client')} />
      </Champ>
      <Champ label="Adresse">
        <input className="saisie" value={v.adresse} onChange={set('adresse')} placeholder="N°, rue, code postal, ville" />
      </Champ>

      <div className="ligne-champs">
        <Champ label="Date de début">
          <input type="date" className="saisie" value={v.date_debut} onChange={set('date_debut')} />
        </Champ>
        <Champ label="Date de fin">
          <input type="date" className="saisie" value={v.date_fin} onChange={set('date_fin')} />
        </Champ>
      </div>

      <div className="ligne-champs">
        <Champ label="Responsable">
          <input className="saisie" value={v.responsable} onChange={set('responsable')} />
        </Champ>
        <Champ label="Statut">
          <select className="saisie" value={v.statut} onChange={set('statut')}>
            {STATUTS_CHANTIER.map((s) => (
              <option key={s} value={s}>
                {STATUT_META[s].label}
              </option>
            ))}
          </select>
        </Champ>
      </div>

      <div className="ligne-champs">
        <Champ label="Gravité">
          <select className="saisie" value={v.gravite} onChange={set('gravite')}>
            {GRAVITES.map((g) => (
              <option key={g} value={g}>
                {GRAVITE_META[g].label}
              </option>
            ))}
          </select>
        </Champ>
        <Champ label="Coordonnées (lat, lng)">
          <div className="rangee" style={{ flexWrap: 'nowrap' }}>
            <input className="saisie" value={v.lat} onChange={set('lat')} placeholder="45.75" inputMode="decimal" />
            <input className="saisie" value={v.lng} onChange={set('lng')} placeholder="4.85" inputMode="decimal" />
          </div>
        </Champ>
      </div>
      <p className="petit muet" style={{ marginTop: -4 }}>
        Les coordonnées sont facultatives : sans elles, le chantier n'apparaît pas sur la carte.
      </p>
    </Modale>
  );
}
