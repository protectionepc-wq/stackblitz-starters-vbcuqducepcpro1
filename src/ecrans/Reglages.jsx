import { useRef, useState } from 'react';
import { Kpi, Modale, Paire, Section } from '../components/ui';
import { fmtDateHeure, fmtTaille } from '../lib/format';
import { AVEC_SEED, CLE_STOCKAGE, construireSauvegarde, extraireDonnees } from '../lib/store';

export default function Reglages({ donnees, actions, erreurStockage }) {
  const fichier = useRef(null);
  const [message, setMessage] = useState(null);
  const [enAttente, setEnAttente] = useState(null); // sauvegarde importée en attente de choix
  const [confirmation, setConfirmation] = useState(null);

  const sauvegarde = construireSauvegarde(donnees);
  const poids = new Blob([JSON.stringify(sauvegarde)]).size;

  const exporter = () => {
    const blob = new Blob([JSON.stringify(sauvegarde, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const jour = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    a.href = url;
    a.download = `epcpro-sauvegarde-${jour}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage({ type: 'succes', texte: 'Sauvegarde exportée.' });
  };

  const lireFichier = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const json = JSON.parse(await f.text());
      const importees = extraireDonnees(json);
      setEnAttente({ nom: f.name, donnees: importees });
      setMessage(null);
    } catch (err) {
      setMessage({ type: 'erreur', texte: `Import impossible : ${err.message}` });
    } finally {
      e.target.value = '';
    }
  };

  const compter = (d) =>
    `${d.chantiers.length} chantiers · ${d.chantier_phases.length} phases · ${d.chantier_photos.length} photos · ${d.chantier_documents.length} documents`;

  return (
    <>
      {!donnees.chantiers.length && (
        <div className="alerte alerte--info">
          Aucune donnée sur cet appareil. Importez votre fichier de sauvegarde EPC Pro (bouton « Importer un
          fichier » ci-dessous) pour retrouver vos chantiers.
        </div>
      )}
      {message && <div className={`alerte alerte--${message.type}`}>{message.texte}</div>}
      {erreurStockage && (
        <div className="alerte alerte--attention">
          Les données n'ont pas pu être enregistrées sur cet appareil ({erreurStockage}). Exportez une sauvegarde
          pour ne rien perdre.
        </div>
      )}

      <Section titre="Contenu">
        <div className="grille grille--kpi">
          <Kpi valeur={donnees.chantiers.length} label="Chantiers" />
          <Kpi valeur={donnees.chantier_phases.length} label="Phases" />
          <Kpi valeur={donnees.chantier_photos.length} label="Photos" />
          <Kpi valeur={donnees.chantier_documents.length} label="Documents" />
        </div>
      </Section>

      <Section titre="Sauvegarde">
        <div className="carte carte--padding">
          <Paire label="Format">EPC Pro · version {sauvegarde.version}</Paire>
          <Paire label="Poids estimé">{fmtTaille(poids)}</Paire>
          <Paire label="Clé locale">{CLE_STOCKAGE}</Paire>
          <div className="rangee" style={{ marginTop: 14 }}>
            <button className="btn btn--principal" onClick={exporter}>
              ⬇️ Exporter la sauvegarde
            </button>
            <button className="btn" onClick={() => fichier.current?.click()}>
              ⬆️ Importer un fichier
            </button>
            <input ref={fichier} type="file" accept="application/json,.json" hidden onChange={lireFichier} />
          </div>
          <p className="petit muet" style={{ marginBottom: 0 }}>
            Le fichier exporté reprend exactement le format de l'export d'origine : il peut être réimporté ici ou
            réinjecté dans la base.
          </p>
        </div>
      </Section>

      <Section titre="Données locales">
        <div className="carte carte--padding">
          <p className="petit muet" style={{ marginTop: 0 }}>
            L'application fonctionne hors ligne : tout est stocké dans le navigateur de cet appareil. Les photos et
            documents ne sont pas copiés localement — seuls leurs liens signés le sont, et ceux-ci expirent.
          </p>
          <button className="btn btn--danger" onClick={() => setConfirmation('reinit')}>
            {AVEC_SEED ? '♻️ Revenir aux données du fichier initial' : '🗑 Effacer les données de cet appareil'}
          </button>
        </div>
      </Section>

      <Section titre="À propos">
        <div className="carte carte--padding">
          <Paire label="Application">EPC Pro — suivi de chantiers</Paire>
          <Paire label="Métier">Pose et dépose de filets de sécurité</Paire>
          <Paire label="Sauvegarde chargée">{fmtDateHeure(sauvegarde.exported_at)}</Paire>
          <Paire label="SIRET">83395595800016</Paire>
        </div>
      </Section>

      {enAttente && (
        <Modale
          titre="Importer la sauvegarde"
          onFermer={() => setEnAttente(null)}
          pied={
            <>
              <button
                className="btn btn--principal"
                onClick={() => {
                  actions.fusionnerAvec(enAttente.donnees);
                  setMessage({ type: 'succes', texte: 'Sauvegarde fusionnée avec les données existantes.' });
                  setEnAttente(null);
                }}
              >
                Fusionner
              </button>
              <button
                className="btn btn--danger"
                onClick={() => {
                  actions.remplacerTout(enAttente.donnees);
                  setMessage({ type: 'succes', texte: 'Données remplacées par la sauvegarde importée.' });
                  setEnAttente(null);
                }}
              >
                Remplacer tout
              </button>
              <button className="btn" onClick={() => setEnAttente(null)}>
                Annuler
              </button>
            </>
          }
        >
          <p className="gras">{enAttente.nom}</p>
          <p className="petit muet">{compter(enAttente.donnees)}</p>
          <p className="petit">
            <b>Fusionner</b> conserve les chantiers actuels et met à jour ceux qui portent le même identifiant.
            <br />
            <b>Remplacer tout</b> efface les données de cet appareil au profit du fichier.
          </p>
        </Modale>
      )}

      {confirmation === 'reinit' && (
        <Modale
          titre={AVEC_SEED ? 'Revenir aux données initiales ?' : 'Effacer les données ?'}
          onFermer={() => setConfirmation(null)}
          pied={
            <>
              <button
                className="btn btn--danger"
                onClick={() => {
                  actions.reinitialiser();
                  setConfirmation(null);
                  setMessage({
                    type: 'info',
                    texte: AVEC_SEED
                      ? "Données rechargées depuis le fichier de sauvegarde livré avec l'application."
                      : 'Données effacées de cet appareil.',
                  });
                }}
              >
                Réinitialiser
              </button>
              <button className="btn" onClick={() => setConfirmation(null)}>
                Annuler
              </button>
            </>
          }
        >
          <p>Toutes les modifications faites sur cet appareil seront perdues.</p>
          <p className="petit muet">Exportez d'abord une sauvegarde si vous souhaitez les conserver.</p>
        </Modale>
      )}
    </>
  );
}
