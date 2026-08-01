# Données de démarrage

Ce dossier peut contenir un fichier `backup.json` : une sauvegarde EPC Pro (format `app` / `version` /
`exported_at` / `counts` / `data`) utilisée pour amorcer l'application au premier lancement.

**Ce fichier n'est volontairement pas versionné** (`.gitignore`) : une sauvegarde réelle contient les
noms et adresses des clients ainsi que des liens de stockage **signés** vers les photos et documents,
valables plusieurs mois. Les publier dans un dépôt public reviendrait à rendre ces fichiers
téléchargeables par n'importe qui.

Deux façons de charger vos données :

1. **Localement** — déposer la sauvegarde ici sous le nom `backup.json`, puis relancer `npm run dev`.
2. **Depuis l'application** — écran *Réglages* → *Importer un fichier*. Les données sont alors
   stockées dans le navigateur uniquement, et jamais dans le dépôt.
