# HeriTech

Prototype de l’équipe HeriTech (ESATIC) pour l’In’Tech Challenge 2026, sur le besoin de **Lagune Exploration Afrique (LEA)** : numériser les fiches log de terrain, les faire valider au siège, informer les villages et rendre le projet visible.

Tout est en **frontend**, avec des données de démonstration (site Anta Mining à Bongouanou, équipes, villages et personnes fictifs). Le serveur du siège est simulé.

## Les briques

| Dossier | Brique | Pour qui | Techno |
| --- | --- | --- | --- |
| `apps/terrain` | Appli tablette « HeriTech Terrain » | Géologues sur le terrain | Expo (SDK 58), React Native |
| `apps/siege` | Plateforme du siège | Superviseur, direction, communication | React, Vite, Leaflet |
| `apps/site` | Site public et visite 3D | Partenaires, grand public, villages | React, Vite, MapLibre |

### Appli tablette (`apps/terrain`)
Carte satellite du permis, saisie des fiches dans l’ordre de la fiche papier de LEA (sol et affleurement), GPS de la tablette ou GPS Garmin de LEA, alerte doublon à moins de 20 m, contrôle « dans le permis », boussole et clinomètre, photos, scan IA des fiches papier, synchronisation (simulée), exports CSV, GPX, GeoJSON, KML et Leapfrog. Marche sans réseau. Détails dans `apps/terrain/README.md`.

### Plateforme du siège (`apps/siege`)
- **Tableau de bord** : avancement de la grille, fiches à valider, activité, prélèvements par équipe.
- **Validation** : file des fiches reçues, contrôles automatiques (valeurs anormales, doublons), carte du point, décision « Valider » ou « Demander une correction » avec un message au géologue.
- **Carte des sites** : toutes les fiches sur l’image satellite, filtres par type et équipe.
- **Fiches et exports** : tableau complet, export CSV dans les colonnes de la fiche LEA, export GeoJSON pour les SIG.
- **Villages** : message aux villages avant un passage d’équipe (SMS, message vocal en langue locale, réunion), consentement, suivi des réponses.
- **Contenus réseaux** : les chiffres du terrain deviennent des publications (visuel aux couleurs de LEA, texte), avec un contrôle de confidentialité et une validation par la communication.

### Site public (`apps/site`)
- **Accueil** : survol 3D du permis en direct, chiffres du projet, méthode, actualités.
- **Visite 3D** : visite guidée du permis sur l’imagerie satellite posée sur le relief réel (5 étapes). Les vues au sol à 360° s’ajouteront à partir de photos panoramiques du site.
- **Communautés** : prochains passages, questions fréquentes, ligne villages, formulaire de signalement.

## Lancer le projet

Il faut Node.js 20 ou plus récent.

```bash
git clone https://github.com/Strong-Ari/heritech.git
cd heritech
npm run install:all
```

Puis, chacun dans un terminal :

```bash
npm run siege     # plateforme du siège : http://localhost:5173
npm run site      # site public : http://localhost:5174
npm run terrain   # appli tablette : scanner le QR code avec Expo Go (SDK 58)
```

La carte satellite, le survol 3D et les polices demandent internet.

## Organisation du code

- Les deux applis web réutilisent le code métier de l’appli tablette (`apps/terrain/src/domain` et `apps/terrain/src/data/seed.ts`) : codes de la fiche LEA, règles (permis, doublons, champs obligatoires), conversion UTM 30N, données de démonstration. Dans les applis web, `@/` pointe vers `apps/terrain/src` et `~/` vers leur propre `src`.
- Charte : noir (#0D0D0D) pour l’en-tête, bleu LEA (#075697), jaune du logo (#FFC800) en accent, polices Krona One et Kumbh Sans, comme le site de LEA.
- Fonds de carte : Esri World Imagery, OpenStreetMap ; relief : AWS Terrain Tiles.

## Suite prévue

1. API du siège (`/api/v1/sync/push` et `/pull`) et base de données, pour remplacer la simulation.
2. Envoi réel des SMS et messages vocaux par un opérateur local.
3. Vues au sol à 360° dans la visite.
4. APK de l’appli tablette (EAS Build), carte hors ligne et lecture IA des fiches sans réseau.
