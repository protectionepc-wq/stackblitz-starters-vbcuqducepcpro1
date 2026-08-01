import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Section, Vide } from '../components/ui';
import { STATUTS_CHANTIER, statutMeta } from '../lib/schema';

const marqueur = (couleur) =>
  L.divIcon({
    className: '',
    html: `<div class="marqueur" style="background:${couleur}"></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 22],
    popupAnchor: [0, -20],
  });

export default function CarteGeo({ donnees, onOuvrirChantier }) {
  const conteneur = useRef(null);
  const carte = useRef(null);
  const couche = useRef(null);
  const [statut, setStatut] = useState('tous');

  const points = useMemo(
    () =>
      donnees.chantiers.filter(
        (c) => !c.archived_at && typeof c.lat === 'number' && typeof c.lng === 'number' && (statut === 'tous' || c.statut === statut),
      ),
    [donnees.chantiers, statut],
  );

  // Initialisation unique de la carte Leaflet.
  useEffect(() => {
    if (carte.current || !conteneur.current) return;
    carte.current = L.map(conteneur.current, { scrollWheelZoom: true }).setView([46.5, 3.5], 6);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 19,
    }).addTo(carte.current);
    couche.current = L.layerGroup().addTo(carte.current);
    return () => {
      carte.current?.remove();
      carte.current = null;
    };
  }, []);

  // Rafraîchit les marqueurs à chaque changement de filtre ou de données.
  useEffect(() => {
    if (!carte.current || !couche.current) return;
    couche.current.clearLayers();
    if (!points.length) return;

    for (const c of points) {
      const meta = statutMeta(c.statut);
      const popup = document.createElement('div');
      popup.innerHTML = `<b>${c.reference || 'Chantier'}</b><br/>${c.client || ''}<br/><span style="color:${meta.color}">${meta.label}</span><br/>`;
      const bouton = document.createElement('button');
      bouton.textContent = 'Ouvrir la fiche →';
      bouton.style.cssText =
        'margin-top:6px;border:none;background:#c45000;color:#fff;border-radius:6px;padding:5px 9px;font-weight:600;cursor:pointer';
      bouton.onclick = () => onOuvrirChantier(c.id);
      popup.appendChild(bouton);

      L.marker([c.lat, c.lng], { icon: marqueur(meta.color) }).addTo(couche.current).bindPopup(popup);
    }

    carte.current.fitBounds(
      points.map((c) => [c.lat, c.lng]),
      { padding: [40, 40], maxZoom: 13 },
    );
  }, [points, onOuvrirChantier]);

  const sansCoordonnees = donnees.chantiers.filter((c) => !c.archived_at && (c.lat === null || c.lng === null));

  return (
    <>
      <div className="filtres" role="group" aria-label="Filtrer la carte">
        <button type="button" className="filtre" aria-pressed={statut === 'tous'} onClick={() => setStatut('tous')}>
          Tous ({donnees.chantiers.filter((c) => !c.archived_at).length})
        </button>
        {STATUTS_CHANTIER.map((s) => (
          <button key={s} type="button" className="filtre" aria-pressed={statut === s} onClick={() => setStatut(s)}>
            {statutMeta(s).label}
          </button>
        ))}
      </div>

      <div ref={conteneur} className="carte-geo" />

      <div className="rangee" style={{ marginTop: 10 }}>
        {STATUTS_CHANTIER.map((s) => (
          <span key={s} className="puce">
            <span style={{ width: 9, height: 9, borderRadius: 99, background: statutMeta(s).color, display: 'inline-block' }} />
            {statutMeta(s).label}
          </span>
        ))}
        <span className="puce">{points.length} chantier(s) localisé(s)</span>
      </div>

      {sansCoordonnees.length > 0 && (
        <Section titre="Sans coordonnées" compteur={sansCoordonnees.length}>
          <div className="carte carte--padding">
            {sansCoordonnees.map((c) => (
              <button
                key={c.id}
                className="paire"
                onClick={() => onOuvrirChantier(c.id)}
                style={{ width: '100%', background: 'none', border: 'none', borderBottom: '1px solid var(--bordure)', textAlign: 'left', cursor: 'pointer' }}
              >
                <span className="gras">{c.reference}</span>
                <span className="petit muet">{c.adresse || 'adresse non renseignée'}</span>
              </button>
            ))}
          </div>
        </Section>
      )}

      {!points.length && !sansCoordonnees.length && <Vide icone="🗺" titre="Aucun chantier à afficher" />}
    </>
  );
}
