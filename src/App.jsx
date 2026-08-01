import { useCallback, useEffect, useState } from 'react';
import FormulaireChantier from './components/FormulaireChantier';
import CarteGeo from './ecrans/CarteGeo';
import DetailChantier from './ecrans/DetailChantier';
import Galerie from './ecrans/Galerie';
import ListeChantiers from './ecrans/ListeChantiers';
import Planning from './ecrans/Planning';
import Reglages from './ecrans/Reglages';
import TableauDeBord from './ecrans/TableauDeBord';
import { useDonnees } from './lib/store';

const ECRANS = [
  { cle: 'accueil', label: 'Accueil', icone: '📊' },
  { cle: 'chantiers', label: 'Chantiers', icone: '🏗' },
  { cle: 'planning', label: 'Planning', icone: '🗓' },
  { cle: 'carte', label: 'Carte', icone: '🗺' },
  { cle: 'photos', label: 'Photos', icone: '📷' },
  { cle: 'reglages', label: 'Réglages', icone: '⚙️' },
];

const TITRES = {
  accueil: 'Tableau de bord',
  chantiers: 'Chantiers',
  planning: 'Planning des phases',
  carte: 'Carte des chantiers',
  photos: 'Photothèque',
  reglages: 'Réglages',
};

export default function App() {
  const { donnees, actions, erreurStockage } = useDonnees();
  const [ecran, setEcran] = useState('accueil');
  const [chantierId, setChantierId] = useState(null);
  const [nouveau, setNouveau] = useState(false);

  const ouvrirChantier = useCallback((id) => {
    setChantierId(id);
    setEcran('chantiers');
    window.scrollTo({ top: 0 });
  }, []);

  const allerA = useCallback((cle) => {
    setChantierId(null);
    setEcran(cle);
    window.scrollTo({ top: 0 });
  }, []);

  // Le bouton « retour » du navigateur ferme la fiche ouverte plutôt que l'application.
  useEffect(() => {
    if (!chantierId) return;
    window.history.pushState({ fiche: chantierId }, '');
    const surRetour = () => setChantierId(null);
    window.addEventListener('popstate', surRetour);
    return () => window.removeEventListener('popstate', surRetour);
  }, [chantierId]);

  const enFiche = chantierId && ecran === 'chantiers';

  return (
    <div className="app">
      <header className="entete">
        <div className="entete__logo">🪢</div>
        <div style={{ minWidth: 0 }}>
          <div className="entete__titre">EPC Pro</div>
          <div className="entete__sous">{enFiche ? 'Fiche chantier' : TITRES[ecran]}</div>
        </div>
        <div className="entete__actions">
          <button className="btn btn--petit btn--fantome" onClick={() => setNouveau(true)}>
            + Chantier
          </button>
        </div>
      </header>

      <main className="contenu">
        {erreurStockage && ecran !== 'reglages' && (
          <div className="alerte alerte--attention">
            Enregistrement local impossible — pensez à exporter une sauvegarde depuis les réglages.
          </div>
        )}

        {ecran === 'accueil' && (
          <TableauDeBord donnees={donnees} onOuvrirChantier={ouvrirChantier} onAllerA={allerA} />
        )}

        {ecran === 'chantiers' &&
          (enFiche ? (
            <DetailChantier
              donnees={donnees}
              actions={actions}
              chantierId={chantierId}
              onRetour={() => setChantierId(null)}
            />
          ) : (
            <ListeChantiers donnees={donnees} onOuvrirChantier={ouvrirChantier} onNouveau={() => setNouveau(true)} />
          ))}

        {ecran === 'planning' && <Planning donnees={donnees} onOuvrirChantier={ouvrirChantier} />}
        {ecran === 'carte' && <CarteGeo donnees={donnees} onOuvrirChantier={ouvrirChantier} />}
        {ecran === 'photos' && <Galerie donnees={donnees} onOuvrirChantier={ouvrirChantier} />}
        {ecran === 'reglages' && <Reglages donnees={donnees} actions={actions} erreurStockage={erreurStockage} />}
      </main>

      <nav className="nav">
        {ECRANS.map((e) => (
          <button
            key={e.cle}
            className="nav__item"
            aria-current={ecran === e.cle ? 'page' : undefined}
            onClick={() => allerA(e.cle)}
          >
            <span>{e.icone}</span>
            <span>{e.label}</span>
          </button>
        ))}
      </nav>

      {nouveau && (
        <FormulaireChantier
          onFermer={() => setNouveau(false)}
          onValider={(valeurs) => {
            const chantier = actions.creerChantier(valeurs);
            setNouveau(false);
            ouvrirChantier(chantier.id);
          }}
        />
      )}
    </div>
  );
}
