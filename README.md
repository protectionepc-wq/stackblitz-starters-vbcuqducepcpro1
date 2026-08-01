# EPC Pro — suivi de chantiers

Application web de suivi des chantiers de **pose et dépose de filets de sécurité**, construite
autour de la sauvegarde `epcprosauvegarde` (export EPC Pro v1 du 01/08/2026 : 33 chantiers,
55 phases, 117 photos, 3 documents, 2 notes).

[Ouvrir dans StackBlitz ⚡️](https://stackblitz.com/~/github.com/protectionepc-wq/stackblitz-starters-vbcuqducepcpro1)

## Démarrer

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # bundle de production dans dist/
npm run preview  # sert le bundle de production
```

### Charger vos données

Le dépôt étant public, la sauvegarde réelle **n'est pas versionnée** : elle contient les noms et
adresses des clients ainsi que des liens de stockage signés vers les photos (valables plusieurs mois).
Au premier lancement, l'application démarre donc à vide. Deux façons de la remplir :

1. déposer votre export sous `src/data/backup.json`, puis relancer `npm run dev` — il sert alors de
   jeu de données de départ ;
2. écran **Réglages → Importer un fichier** — les données restent dans le navigateur.

Voir `src/data/README.md`.

## Écrans

| Écran | Contenu |
| --- | --- |
| **Accueil** | KPI (actifs, en cours, terminés, en retard), répartition par statut, activité sur 8 mois, chantiers en cours, prochains démarrages, indicateurs sécurité |
| **Chantiers** | Recherche plein texte (référence, client, adresse, responsable, remarques), filtres statut / responsable / archivés, 5 tris, création |
| **Fiche chantier** | 6 onglets : Infos, Sécurité, Phases, Photos, Notes, Documents — plus partage texte, fiche PDF imprimable, itinéraire, archivage, suppression |
| **Planning** | Phases groupées par mois (du plus récent au plus ancien), filtres par statut, repérage des retards, ajout à Google Agenda |
| **Carte** | Marqueurs Leaflet/OpenStreetMap colorés par statut, liste des chantiers sans coordonnées |
| **Photos** | Photothèque globale groupée par chantier, filtres catégorie (avant / pendant / après), visionneuse plein écran |
| **Réglages** | Export et import de sauvegarde (fusion ou remplacement), retour aux données initiales |

## Données

Le modèle reprend à l'identique celui de la sauvegarde, ce qui rend l'export réversible :

- `chantiers` — référence, client, adresse, dates, responsable, statut (`a_preparer`, `en_cours`,
  `termine`), gravité, réserves, action corrective, coordonnées GPS, archivage
- `chantier_phases` — nom, description, dates, statut (`a_faire`, `en_cours`, `terminee`),
  type (`pose`, `depose`), ordre
- `chantier_notes`, `chantier_photos` (catégories `avant` / `pendant` / `apres`),
  `chantier_documents` (métadonnées), `user_roles`

La **checklist sécurité** est composée des 9 points de contrôle du modèle d'origine, répartis en trois
étapes : préparation (accès, balisage, supports), installation (ancrages, filets, fixations, tension)
et réception (zone nettoyée, contrôle final).

### Stockage

Tout est conservé dans le navigateur (`localStorage`, clé `epc-pro.donnees.v1`) et amorcé au premier
lancement depuis `src/data/backup.json` s'il est présent. L'application fonctionne donc hors ligne,
sans serveur.

L'export produit un fichier au même format que la sauvegarde d'origine (`app`, `version`,
`exported_at`, `counts`, `data`), réimportable ici ou réinjectable en base.

> Les photos et documents ne sont pas copiés localement : la sauvegarde ne contient que des **liens
> signés** vers le stockage Supabase, avec une date d'expiration. Passé ce délai, les vignettes
> affichent « lien expiré » ; il faut alors réimporter une sauvegarde à jour.

## Organisation du code

```
src/
  main.jsx                 point d'entrée React
  App.jsx                  navigation, en-tête, barre d'onglets
  styles.css               design system (variables CSS, mobile-first)
  data/backup.json         sauvegarde de démarrage, optionnelle et non versionnée
  lib/schema.js            modèle, libellés, normalisation des enregistrements
  lib/store.js             état, persistance locale, import/export/fusion
  lib/selecteurs.js        filtres, statistiques, avancements, planning
  lib/format.js            dates, tailles, recherche sans accents
  lib/fiche.js             fiche texte, fiche HTML imprimable, liens Maps/Agenda
  components/              briques d'interface réutilisables
  ecrans/                  un fichier par écran
legacy/prototype-v0.jsx    prototype initial, conservé pour référence
```

## Pile technique

React 19, Vite 8, Leaflet 1.9 — aucune dépendance de composants tierce, styles écrits à la main.
