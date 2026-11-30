<p align="center">
  <img src="docs/images/banner.jpg" alt="HeriTech : le permis Anta Mining vu en 3D, avec la grille de prélèvement" width="100%" />
</p>

<p align="center">
  <img alt="Expo SDK 58" src="https://img.shields.io/badge/Expo-SDK%2058-0D0D0D?logo=expo&logoColor=white" />
  <img alt="React Native" src="https://img.shields.io/badge/React%20Native-0.88-075697?logo=react&logoColor=white" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-075697?logo=react&logoColor=white" />
  <img alt="Vite 6" src="https://img.shields.io/badge/Vite-6-0D0D0D?logo=vite&logoColor=FFC800" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-075697?logo=typescript&logoColor=white" />
  <img alt="Leaflet et MapLibre" src="https://img.shields.io/badge/Cartes-Leaflet%20%2B%20MapLibre-0D0D0D" />
  <img alt="Hors ligne" src="https://img.shields.io/badge/Terrain-hors%20ligne-FFC800?labelColor=0D0D0D" />
</p>

<p align="center">
  <b>Une fiche saisie sur le terrain, validée au siège le jour même,<br/>annoncée aux localités et racontée au public.</b>
</p>

<p align="center">
  <a href="#-démarrer-en-5-minutes">Démarrer</a> &nbsp;|&nbsp;
  <a href="#-lappli-tablette">Appli tablette</a> &nbsp;|&nbsp;
  <a href="#-la-plateforme-du-siège">Plateforme du siège</a> &nbsp;|&nbsp;
  <a href="#-le-site-public-et-la-visite-3d">Site et visite 3D</a> &nbsp;|&nbsp;
  <a href="#-démo-pour-le-jury-en-6-minutes">Démo jury</a> &nbsp;|&nbsp;
  <a href="#-architecture">Architecture</a>
</p>

---

## 🧭 Le besoin

Pendant la visite d’immersion chez **Lagune Exploration Afrique (LEA)**, nous avons vu comment travaillent les géologues sur le permis d’Anta Mining, à Bongouanou :

- les fiches log sont remplies **à la main**, puis ressaisies au bureau dans Excel ;
- il n’y a **pas de réseau** sur le site ;
- les données doivent finir dans les **logiciels de LEA** (Excel, Surfer, MapInfo, Leapfrog) ;
- les localités voisines, les partenaires et le public n’ont **aucune vue** sur ce qui se passe.

HeriTech répond à ces quatre points avec une seule chaîne d’information.

```mermaid
flowchart LR
    G["🧑‍🔬 Géologue<br/><b>Appli tablette</b><br/>hors ligne"] -- "synchronisation<br/>au retour du réseau" --> S["🏢 Siège LEA<br/><b>Plateforme web</b><br/>validation, carte, exports"]
    S -- "décision<br/>validée ou à corriger" --> G
    S -- "CSV, GPX, GeoJSON,<br/>KML, Leapfrog" --> L["🗺️ Logiciels de LEA<br/>Excel, Surfer,<br/>MapInfo, QGIS"]
    S -- "SMS et message vocal<br/>avant chaque passage" --> V["🏘️ Localités voisines"]
    S -- "chiffres du terrain<br/>devenus publications" --> R["📣 Réseaux sociaux"]
    S --> P["🌍 <b>Site public</b><br/>visite 3D du permis"]
    V -. "signalements,<br/>questions" .-> P

    style G fill:#075697,color:#fff,stroke:#075697
    style S fill:#0D0D0D,color:#fff,stroke:#0D0D0D
    style P fill:#075697,color:#fff,stroke:#075697
    style L fill:#fff,stroke:#9BA6B2
    style V fill:#FFF6D6,stroke:#FFC800
    style R fill:#FFF6D6,stroke:#FFC800
```

## 🧱 Trois briques, un seul dépôt

| | Brique | Pour qui | Techno | Dossier |
| :-: | --- | --- | --- | --- |
| 📱 | **Appli tablette** HeriTech Terrain | Géologues sur le terrain | Expo SDK 58, React Native | [`apps/terrain`](apps/terrain) |
| 🖥️ | **Plateforme du siège** | Superviseur, direction, communication | React 19, Vite, Leaflet | [`apps/siege`](apps/siege) |
| 🗄️ | **API du siège** | Tablettes, plateforme, site public | Node 22+, PostgreSQL (Supabase) | [`apps/api`](apps/api) |
| 🌍 | **Site public** et **visite 3D** | Partenaires, grand public, localités | React 19, Vite, MapLibre GL | [`apps/site`](apps/site) |

> [!NOTE]
> C’est un **prototype**. Le serveur du siège (`apps/api`, SQLite) est réel, mais toutes les données sont **fictives** : le site Anta Mining, les équipes, les localités et les personnes ont été inventés à partir de ce que nous avons vu pendant l’immersion.

---

## 📱 L’appli tablette

<p align="center"><img src="docs/images/terrain-telephone.jpg" alt="Appli tablette : carte satellite, fiche d’un affleurement, prise de position GPS, codes de couleur, liste des fiches" width="100%" /></p>

Le géologue arrive sur la carte satellite de son permis. Tout ce dont il a besoin tient en un écran : l’avancement de la grille, le prochain point à prélever, et un gros bouton **Nouveau point**.

| Fonction | Détail |
| --- | --- |
| 🗺️ **Carte satellite du permis** | Limites du permis, zone décapée, bas-fond, grille prévue, prélèvements par état, affleurements avec le symbole direction et pendage, position du géologue, ligne vers le prochain point. |
| 📝 **Fiche en 5 ou 6 étapes** | Dans l’ordre exact des colonnes de la fiche papier de LEA, pour le **sol** (Géochimie sol) comme pour l’**affleurement** (Cartographie géologique et structurale). Brouillon sauvé à chaque changement. |
| 📡 **Deux GPS au choix** | GPS de la tablette, avec une moyenne de mesures et un cadran de précision. Ou **GPS Garmin de LEA** : saisie des coordonnées UTM ou import du fichier GPX. |
| 🛑 **Contrôles sur place** | Point hors du permis bloqué. **Alerte doublon** à moins de 20 m, avec justification obligatoire. Champs obligatoires et valeurs anormales signalés avant l’enregistrement. |
| 🧭 **Boussole et clinomètre** | La tablette mesure la direction et le pendage des structures. |
| 📷 **Scan IA des fiches papier** | On photographie une fiche remplie à la main : l’IA lit les cases, celles qui sont douteuses sont surlignées, le géologue vérifie. |
| 🔄 **Synchronisation** | File des fiches en attente, envoi au retour du réseau, retours du superviseur. Paquet de fiches pour l’ordinateur du camp quand le réseau manque plusieurs jours. |
| 🔐 **Traçabilité** | Code à 4 chiffres ou empreinte. Une fiche validée est verrouillée : la modifier crée une nouvelle version, et l’historique garde tout. |

<p align="center"><img src="docs/images/terrain-telephone-2.jpg" alt="Connexion, vérification d’une fiche, correction demandée par le superviseur, synchronisation, scan IA" width="100%" /></p>

<details>
<summary><b>La même appli sur tablette</b></summary>
<br/>
<p align="center"><img src="docs/images/terrain-tablette.jpg" alt="L’appli sur tablette en mode portrait" width="420" /></p>
</details>

---

## 🖥️ La plateforme du siège

<p align="center"><img src="docs/images/siege-home.jpg" alt="Tableau de bord du siège" width="100%" /></p>

| Écran | Ce que fait le superviseur |
| --- | --- |
| **Tableau de bord** | Suit l’avancement de la grille, les fiches à valider, les corrections en attente, l’activité des tablettes et les prélèvements par équipe. |
| **Validation** | Ouvre chaque fiche reçue avec ses contrôles automatiques (valeurs anormales, doublons), sa position sur la carte satellite et toutes les colonnes de la fiche LEA. Il **valide**, ou **demande une correction** avec un message que le géologue reçoit sur sa tablette. |
| **Carte des sites** | Voit toutes les fiches sur l’image satellite ou le plan, filtrées par type et par équipe. |
| **Fiches et exports** | Cherche une fiche, exporte en **CSV dans les colonnes de la fiche LEA** ou en **GeoJSON** pour les SIG. |
| **Localités** | Prévient les localités avant un passage d’équipe, par **SMS**, **message vocal en agni, baoulé ou dioula**, ou **réunion**. Respecte le consentement et suit la réponse de chaque localité. |
| **Réseaux sociaux** | Une affiche ou une vidéo de 12 s (créée automatiquement à partir des chiffres du terrain), publiée **pour de vrai** sur la page Facebook et le compte Instagram de LEA, tout de suite ou à l’heure choisie. La communication valide ce que proposent les autres. Bloque les données sensibles (coordonnées, références, teneurs). |

<table>
  <tr>
    <td width="50%"><img src="docs/images/siege-validation.jpg" alt="Validation des fiches" /><br/><sub><b>Validation</b> : une fiche, ses contrôles, sa position, une décision.</sub></td>
    <td width="50%"><img src="docs/images/siege-carte.jpg" alt="Carte des sites" /><br/><sub><b>Carte des sites</b> : toutes les fiches reçues sur l’image satellite.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/siege-villages.jpg" alt="Message aux localités" /><br/><sub><b>Localités</b> : qui prévenir, comment, et l’aperçu du SMS.</sub></td>
    <td width="50%"><img src="docs/images/siege-contenus.jpg" alt="Contenus réseaux" /><br/><sub><b>Contenus réseaux</b> : des données au visuel, avec un contrôle de confidentialité.</sub></td>
  </tr>
</table>

---

## 🌍 Le site public et la visite 3D

<p align="center"><img src="docs/images/site-accueil.jpg" alt="Accueil du site public avec le survol 3D du permis" width="100%" /></p>

- **Accueil** : le permis tourne en 3D derrière le titre. Suivent les chiffres du projet, la méthode, les actualités et la ligne localités.
- **Visite 3D** : une visite guidée en 5 étapes (le permis, la grille, la zone décapée, le bas-fond, le relief). C’est la **vraie imagerie satellite posée sur le vrai relief**, pas un modèle simplifié. On peut tourner et zoomer librement, ou lancer la visite automatique.
- **Communautés** : les prochains passages d’équipe, les questions fréquentes (« mes champs seront-ils abîmés ? »), la ligne localités et un formulaire de signalement avec numéro de suivi.

<p align="center"><img src="docs/images/site-visite.jpg" alt="Visite 3D : la zone décapée et le bas-fond" width="100%" /></p>

- **Visiter à pied** (`/visiter`, puis « Entrer sur le site ») : on marche dans le site d’orpaillage reconstitué d’après la visite d’immersion. Le camp en latérite (abri des cuves, groupe électrogène, conteneurs, pick-up, pelle garée), la piste, la fosse en gradins avec ses couches (latérite, graviers, roche altérée), l’eau jaune chargée de sédiments, les tas de déblais, la zone décapée, puis la forêt dense et les collines dans la brume.
  - **Textures réelles** : les sols, écorces, feuilles, herbes et le ciel viennent de photos (Poly Haven, licence CC0). Les sols se mélangent selon le relief, sans répétition visible ; les parois de la fosse montrent les couches à l’horizontale.
  - **Végétation** : environ 16 000 arbres (fromagers à contreforts, arbres de canopée, palmiers à huile, bananiers, sous-bois), vrais en 3D près du visiteur et en « imposteurs » au loin ; herbe animée par le vent qui s’écarte quand on marche dedans.
  - **Lumière** : ciel HDR réel, soleil avec ombres, eau qui reflète le ciel, brume humide sur l’horizon.
  - **Vidéos du terrain** : 7 points jaunes dans la scène. Près d’un point, on regarde la vidéo filmée à cet endroit pendant l’immersion, et la séquence correspondante du reportage « Au cœur de LEA » (YouTube).
  - **Qualité** haute, moyenne ou basse (menu en haut à gauche) ; la page propose de baisser si l’appareil peine.

Le code de cette visite est dans [`apps/site/public/terrain`](apps/site/public/terrain) : `js/monde.js` (relief et zones), `js/sol.js` (textures du sol), `js/arbres.js` (arbres), `js/vegetation.js`, `js/decor.js`, `js/eau.js`, `js/ciel.js` et `js/main.js` (rendu, déplacement, vidéos).

---

### Publier sur Facebook et Instagram

1. Sur [developers.facebook.com](https://developers.facebook.com/apps), créez une application de type **Entreprise** et ajoutez **Facebook Login**.
2. Dans Facebook Login, ajoutez l’adresse de retour `https://<adresse de l’API>/api/v1/social/callback`.
3. Sur le serveur de l’API, définissez `META_APP_ID`, `META_APP_SECRET`, `PUBLIC_URL` (adresse de l’API) et `SIEGE_URL` (adresse du siège).
4. Dans le siège, **Réseaux sociaux > Comptes > Se connecter avec Facebook**, avec un compte administrateur de la page de LEA. Le compte Instagram doit être professionnel et relié à la page.

Tant que l’application Meta est en mode développement, seuls ses administrateurs et testeurs peuvent la connecter, ce qui suffit pour la page de LEA. Instagram télécharge l’image ou la vidéo depuis l’API : il faut donc une API en ligne (`PUBLIC_URL`), pas `localhost`.

---

## 🚀 Démarrer en 5 minutes

**Il faut** : Node.js 20 ou plus récent, et internet (cartes, relief 3D, polices). Pour l’appli tablette, l’application **Expo Go** (SDK 58) sur une tablette ou un téléphone Android.

```bash
git clone https://github.com/Strong-Ari/heritech.git
cd heritech
npm run install:all
```

Puis, chacun dans son terminal :

| Commande | Ce qui s’ouvre |
| --- | --- |
| `npm run dev` | **Tout d'un coup** : API, siège et site (la tablette se lance à part avec `npm run terrain`) |
| `npm run api` | **API du siège** sur **http://localhost:4000** (à lancer en premier). Crée `apps/api/data/heritech.db` au premier lancement |
| `npm run siege` | Plateforme du siège sur **http://localhost:5173** |
| `npm run site` | Site public sur **http://localhost:5174** |
| `npm run terrain` | Appli tablette : scannez le QR code avec Expo Go |

**Comptes de démonstration** (mot de passe `heritech2026`, à changer avec `SEED_PASSWORD` avant le premier lancement de l'API) :
`koffi` (géologue E2), `yao` (E1), `traore` (E3), `nguessan` (E4), `kouame` (superviseur), `bamba` (communication), `admin`.

**Brancher la tablette au siège** : dans l'appli, **Plus, Compte du siège**, entrer l'adresse du serveur (`http://<IP de l'ordinateur>:4000/api/v1`, pas `localhost` sur une vraie tablette), l'identifiant et le mot de passe. Une seule fois, avec du réseau. Ensuite les fiches partent seules à chaque retour du réseau.
Pour tester sans serveur, lancer le siège et le site avec `VITE_API_URL=demo`.

Pour l’appli tablette :

- **Premier lancement** : choisissez un code à 4 chiffres.
- **Si le Wi-Fi bloque la connexion** : lancez `cd apps/terrain && npx expo start --tunnel`.
- **Sans tablette** : `npx expo start --web` ouvre l’appli dans le navigateur. Réduisez alors la fenêtre au format portrait.

Avant de pousser du code, vérifiez les trois applis d’un coup :

```bash
npm run check
```

---

## 🎬 Démo pour le jury en 6 minutes

1. **Tablette, Carte** : on montre le permis sur l’image satellite, l’avancement de la grille et le prochain point à 50 m.
2. **Nouveau point** : le GPS se précise, la position est validée. On tape la profondeur, on choisit la pente sur la rose, puis la couleur et le sol avec les codes de LEA. On enregistre : la référence s’affiche, à écrire sur le sachet.
3. **Synchro** : l’appli montre que les fiches restent en sécurité sans réseau, puis les envoie au siège.
4. **Siège, Validation** : le superviseur ouvre une fiche, voit les contrôles et la carte, demande une correction. Sur la tablette, la fiche passe **À corriger** avec le message.
5. **Siège, Localités puis Contenus** : on prévient deux localités par SMS et message vocal, puis on transforme le chiffre de la semaine en publication LinkedIn.
6. **Site, Visite 3D** : on termine sur le survol du permis, pour montrer ce que LEA peut présenter à ses partenaires.

---

## 🏗️ Architecture

```
heritech/
├── apps/
│   ├── terrain/                 Appli tablette (Expo Router)
│   │   └── src/
│   │       ├── app/             Écrans : carte, fiches, synchro, plus, fiche/, scan, échanges
│   │       ├── components/      Carte satellite (sitemap/), plan hors ligne, cadran GPS, rose des pentes
│   │       ├── domain/          ⭐ Codes LEA, règles métier, types, conversion UTM 30N
│   │       ├── data/            ⭐ Données de démonstration Anta Mining
│   │       ├── services/        GPS et capteurs, synchronisation, import et export, scan IA
│   │       ├── store/           État (zustand) et sauvegarde SQLite
│   │       └── theme/           Couleurs, polices, mise en page téléphone et tablette
│   ├── siege/                   Plateforme du siège (React, Vite, Leaflet)
│   │   └── src/pages/           Tableau de bord, Validation, Carte, Fiches, Relais, Messages, Réseaux sociaux
│   ├── api/                     API du siège (Node, Supabase) : sync, validation, localités, signalements
│   └── site/                    Site public (React, Vite, MapLibre GL)
│       └── src/pages/           Accueil, Visite 3D, Communautés
├── docs/images/                 Captures de ce README
└── package.json                 Raccourcis : install:all, terrain, siege, site, check
```

**Une seule source de vérité.** Les deux applis web réutilisent directement le code métier de l’appli tablette (⭐ ci-dessus) : mêmes codes de la fiche LEA, mêmes règles, mêmes données. Dans `apps/siege` et `apps/site`, l’alias `@/` pointe vers `apps/terrain/src`, et `~/` vers leur propre `src`.

### Les règles métier du cahier des charges

| Règle | Où elle vit | Ce qu’elle fait |
| --- | --- | --- |
| **RG5** position, date, référence | `domain/types.ts`, `store/app.ts` | Chaque fiche a un identifiant unique créé sur la tablette, une position et une date. |
| **RG6** dans le permis | `domain/rules.ts` → `checkPermit` | Un point hors du permis ne peut pas être enregistré. |
| **RG7** doublon à moins de 20 m | `domain/rules.ts` → `findDuplicates` | Alerte sur la tablette, justification obligatoire, signalé au siège. |
| **RG9, RG10** verrouillage et versions | `domain/rules.ts` → `isLocked` | Une fiche validée est verrouillée ; la modifier crée une nouvelle version à revalider. |
| **RG13** journal | `store/app.ts` → `audit` | Chaque création, modification et suppression est notée, avec l’avant et l’après. |

### Échanges avec les logiciels de LEA

| Format | Logiciels | Contenu |
| --- | --- | --- |
| CSV fiche Géochimie sol | Excel, Surfer, MapInfo | Colonnes dans l’ordre de la fiche papier, coordonnées UTM 30N |
| CSV fiche Cartographie | Excel, Surfer, MapInfo | Roche, direction, pendage |
| GPX | Garmin, BaseCamp, MapSource | Waypoints nommés comme sur le terrain (import et export) |
| GeoJSON | QGIS, ArcGIS, MapInfo | Points et limite du permis, avec tous les attributs |
| KML | Google Earth | Pour montrer les points en réunion |
| CSV collar, survey, interval | Leapfrog Geo | Chaque fosse devient un sondage court |

### L’API du siège

| Route | Qui | Rôle |
| --- | --- | --- |
| `POST /auth/login` | tous | Jeton de session (valable 90 jours, pour les longues missions hors réseau) |
| `POST /sync/push` | géologue, superviseur | Reçoit les fiches et le journal. **Idempotent** : même identifiant et même version, rien ne change. Version plus récente : remplace et repasse « en attente » (RG10). La tablette ne peut jamais se valider elle-même |
| `GET /sync/pull?since=N` | géologue | Décisions du superviseur sur les fiches de son équipe, depuis le curseur `N` |
| `GET /points`, `POST /points/validate`, `POST /points/:id/fix` | siège | Liste, validation, demande de correction |
| `GET/PUT /campaigns`, `/posts`, `GET /villages`, `/activity`, `/reports` | siège | Localités, campagnes, publications, signalements |
| `GET /social/connect`, `GET /social/callback`, `GET/DELETE /social/accounts`, `PUT /posts/:id/media`, `POST /posts/:id/publish` | communication | Connexion Facebook/Instagram, publication réelle et programmée |
| `POST /public/reports` | public | Signalement du site, numéro de suivi `SIG-xxxx`, limité à 10 par heure et par connexion |

`npm run api:test` lance 30 vérifications de bout en bout (idempotence, rôles, versions, signalements) sur une base PostgreSQL en mémoire.

### Héberger l'API sur Render

La base est **PostgreSQL chez Supabase** : elle survit aux redémarrages de Render, l'offre gratuite suffit.

1. Supabase : créer le projet, puis appliquer [`apps/api/schema.sql`](apps/api/schema.sql) (ou laisser l'API le faire au premier démarrage avec le rôle `postgres`). Copier l'adresse **Connect, Session pooler**.
2. Sur [render.com](https://render.com) : **New, Blueprint**, choisir le dépôt `Strong-Ari/heritech`.
3. Renseigner `DATABASE_URL` (l'adresse Supabase). Les comptes de démonstration sont créés au premier démarrage avec `SEED_PASSWORD` (par défaut `heritech2026`).
4. L'URL donnée par Render (par exemple `https://heritech-api.onrender.com`) devient :
   - **tablette** : Plus, Compte du siège, adresse `https://heritech-api.onrender.com/api/v1` (ou `EXPO_PUBLIC_API_URL` avant `npm run terrain`) ;
   - **siège** et **site** : variable `VITE_API_URL=https://heritech-api.onrender.com/api/v1` au build (Vercel, Netlify ou autre hébergeur statique).

Vérification : `https://<url>/api/v1/health` doit répondre `{"ok":true}`.

### Ce qui marche sans réseau

| | Sans réseau | Avec réseau |
| --- | :-: | :-: |
| Saisie, contrôles, photos, brouillons | ✅ | ✅ |
| GPS de la tablette et import GPX | ✅ | ✅ |
| Plan du permis (dessiné sur la tablette) | ✅ | ✅ |
| Carte satellite | Plan à la place | ✅ |
| Synchronisation avec le siège | Fiches mises en file, envoyées **automatiquement** au retour du réseau | ✅ |
| Scan IA des fiches papier | Photo gardée, lue plus tard | ✅ |

---

## 🎨 Charte graphique

Reprise du site et du logo de LEA.

| | Couleur | Usage |
| :-: | --- | --- |
| ![#0D0D0D](https://img.shields.io/badge/%20-%20-0D0D0D?style=flat-square) | Noir `#0D0D0D` | En-têtes et barres de navigation, comme le site de LEA |
| ![#075697](https://img.shields.io/badge/%20-%20-075697?style=flat-square) | Bleu LEA `#075697` | Couleur principale : boutons, sélections, bandeaux |
| ![#FFC800](https://img.shields.io/badge/%20-%20-FFC800?style=flat-square) | Jaune du logo `#FFC800` | Accent seulement : onglet actif, fiches à envoyer |
| ![#F2F4F7](https://img.shields.io/badge/%20-%20-F2F4F7?style=flat-square) | Gris clair `#F2F4F7` | Fond des écrans, cartes blanches par-dessus |

Polices : **Krona One** pour les titres et **Kumbh Sans** pour le texte, comme sur laguneexplorationafrique.net.

---

## 🛣️ Feuille de route

- [x] Appli tablette hors ligne, fiches sol et affleurement, deux GPS, contrôles, exports
- [x] Plateforme du siège : validation, carte, exports, localités, contenus
- [x] Site public et visite 3D sur l’imagerie et le relief réels
- [x] API du siège et base de données Supabase (`/api/v1/sync/push` et `/pull`), comptes et rôles
- [ ] Envoi des photos au serveur (elles restent sur la tablette pour l'instant)
- [ ] Envoi réel des SMS et appels vocaux par un opérateur ivoirien
- [x] Visite à pied réaliste du site, avec les vidéos tournées pendant l’immersion
- [ ] APK de l’appli (EAS Build) : carte satellite hors ligne, lecture IA sans réseau, base chiffrée
- [ ] Listes de codes officielles de LEA à la place des codes proposés (régolithe, paysage, type de sol, humidité, quartz, roche)

## 🤝 Travailler à plusieurs

- Une branche par sujet, par exemple `siege/export-surfer` ou `terrain/photos`, puis une pull request vers `main`.
- `npm run check` doit passer avant chaque pull request.
- Ne jamais mettre de vraie donnée de LEA ni de clé d’API dans le dépôt : les clés vont dans un fichier `.env`, déjà ignoré par Git.

## 🙏 Crédits

**Équipe HeriTech, ESATIC**, pour l’In’Tech Challenge 2026 organisé avec KACEL Consulting, sur le besoin de Lagune Exploration Afrique.
Mentor : M. Kadry Diallo. Encadrant académique : Dr Pandry Ghislain.

Fonds de carte : imagerie [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9), © contributeurs [OpenStreetMap](https://www.openstreetmap.org/copyright). Relief : [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/). Polices : Krona One et Kumbh Sans (Google Fonts). Le logo de LEA appartient à Lagune Exploration Afrique.

<p align="center"><sub>Dépôt privé. Prototype de compétition, données fictives.</sub></p>
