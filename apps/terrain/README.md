# HeriTech Terrain

Application tablette des géologues de LEA, prototype de l’équipe HeriTech (ESATIC) pour l’In’Tech Challenge 2026.
Elle remplace la fiche log papier : le géologue saisit ses points sur le terrain, sans réseau, et les envoie au siège quand il retrouve une connexion.

Frontend seulement : le serveur du siège est simulé dans l’application, les données du site Anta Mining sont fictives.

## Charte graphique

L’interface reprend la charte du site de LEA (laguneexplorationafrique.net) : barres noires en haut et en bas comme l’en-tête et le pied du site, bleu LEA #075697 pour les titres et les sélections, jaune LEA #FAA305 pour les actions, blanc pour les fiches, polices Krona One et Kumbh Sans, angles droits. Le logo de LEA est dans `assets/brand/`.

L’application s’adapte au téléphone comme à la tablette (`src/theme/layout.ts`).

## La carte

La carte affiche le permis sur l’image satellite (Esri World Imagery) ou sur un plan (OpenStreetMap), avec les prélèvements, les affleurements, la grille prévue et la position du géologue. Toucher un point ouvre sa fiche. Sans réseau, l’application affiche un plan du permis dessiné sur la tablette. Pour le pilote, les images du site seront téléchargées à l’avance pour travailler hors ligne.

## Lancer l’application sur la tablette

Il faut Node.js 20 ou plus récent sur le PC, et l’application **Expo Go** (SDK 58) sur la tablette Android, depuis le Play Store.

```bash
cd heritech/apps/terrain
npm install
npx expo start
```

Scannez le QR code affiché avec Expo Go. Le PC et la tablette doivent être sur le même Wi-Fi. Si le réseau de l’école bloque la connexion, lancez `npx expo start --tunnel`.

Au premier lancement, choisissez un code à 4 chiffres. Il est demandé à chaque ouverture.

Pour une démonstration sur un écran de PC : `npx expo start --web`, puis réduisez la fenêtre au format tablette portrait (800 × 1280).

## Ce que fait le prototype

| Écran | Ce qu’on y fait |
| --- | --- |
| Carte | Plan du permis hors ligne : grille prévue, points faits par les 4 équipes, affleurements avec direction et pendage, zone décapée, bas-fond. Le prochain point de la grille est indiqué en mètres et en direction. |
| Nouveau point | Fiche en 5 ou 6 étapes selon le type, dans l’ordre des colonnes de la fiche papier de LEA. Position par le GPS de la tablette (moyenne de mesures) ou par le GPS Garmin de LEA (saisie ou import GPX). Contrôle « dans le permis » et alerte doublon à moins de 20 m. Boussole et clinomètre de la tablette pour les affleurements. Brouillon sauvé à chaque changement. |
| Fiches | Toutes les fiches du site, filtrées par statut. Les corrections demandées par le superviseur sont en tête. |
| Détail d’une fiche | Valeurs, photos, historique des modifications. Une fiche validée est verrouillée : la modifier crée une nouvelle version. |
| Synchro | Fiches en attente, envoi au siège, retours du superviseur, paquet de fiches pour l’ordinateur du camp quand il n’y a pas de réseau. |
| Scanner une fiche papier | Photo d’une fiche remplie à la main, lecture par l’IA, cases douteuses surlignées, création de la fiche numérique après vérification. |
| Échanges | Export CSV (Excel, Surfer, MapInfo), GPX (Garmin), GeoJSON (QGIS, ArcGIS), KML (Google Earth), Leapfrog Geo. Import CSV et GPX. |

## Lecture des fiches par l’IA

Sans clé, le scan marche en mode démonstration et renvoie une ligne lue sur une fiche de l’immersion.
Pour lire de vraies photos, collez une clé d’API Anthropic dans l’onglet Plus, rubrique « Lecture des fiches par l’IA ». Elle est gardée dans le coffre chiffré de la tablette.
Pour le pilote, la clé sera sur le serveur du siège et non sur la tablette.

La lecture sans réseau (ML Kit sur la tablette) demande une version compilée de l’application (EAS Build), qu’Expo Go ne permet pas.

## Codes de la fiche

Les listes Couleur et Végétation viennent de la fiche de codes de LEA photographiée pendant l’immersion.
Les listes Régime du régolithe, Position dans le paysage, Type de sol, Humidité, Quartz et Type de roche sont des codes de terrain courants proposés par l’équipe. Elles sont marquées « À valider avec LEA » dans l’application, et se modifient dans `src/domain/codes.ts`.

## Organisation du code

```
src/app/          écrans (Expo Router)
src/components/   carte SVG, ruban de référence, cadran GPS, rose des pentes, boutons
src/domain/       types, codes LEA, règles métier (permis, doublons, champs obligatoires), UTM 30N
src/services/     GPS et capteurs, synchronisation, import et export, lecture IA
src/store/        état de l’application (zustand), sauvegarde SQLite
src/data/         données de démonstration Anta Mining
src/theme/        couleurs, polices, tailles
```

Vérification des types : `npm run typecheck`.

## Pour la suite

- Brancher `src/services/sync.ts` sur l’API du siège (`/api/v1/sync/push` et `/api/v1/sync/pull`).
- Chiffrer la base de la tablette (SQLCipher) et compiler un APK avec EAS pour le pilote.
- Remplacer les codes proposés par les listes officielles de LEA.
