import { MISSIONS, SITE } from '@/data/seed';
import type { GeoPoint } from '@/domain/types';
import { ROCK_TYPES, labelOf } from '@/domain/codes';
import type { Campaign } from '~/store';

/**
 * Presets de contenus réseaux. Un preset = un objectif, une mise en page et une
 * façon de remplir le visuel à partir des données du terrain. Règle d'or : on
 * montre la méthode, les personnes et la science, jamais les teneurs ni les
 * positions.
 */

export type Layout = 'chiffre' | 'grille' | 'mosaique' | 'etapes' | 'fiche' | 'question' | 'photo' | 'citation';
export type Theme = 'nuit' | 'soleil' | 'papier' | 'terre';
export type Goal = 'credibilite' | 'transparence' | 'pedagogie' | 'recrutement';
export type Net = 'linkedin' | 'facebook' | 'instagram';

export interface Content {
  tag: string;
  headline: string;
  figure?: string;
  sub?: string;
  body?: string;
  items?: { k: string; v: string }[];
  steps?: string[];
  active?: number;
  done?: number; // grille : points faits
  total?: number; // grille : points prévus
  author?: string;
  role?: string;
  photo?: string;
  glyph?: 'cristal' | 'goutte';
}

export interface Ctx {
  site: string;
  mission: string;
  pct: number;
  done: number;
  planned: number;
  soil: number;
  week: number;
  outcrops: number;
  rocks: { label: string; n: number }[];
  teams: number;
  geologists: number;
  localities: number;
  messages: number;
  validated: number;
  days: number;
  avgDepth: number;
  kg: number;
  today: Date;
}

export interface Preset {
  id: string;
  label: string;
  goal: Goal;
  layout: Layout;
  theme: Theme;
  nets: Net[];
  why: string; // pourquoi le publier, en une ligne
  trigger?: (c: Ctx) => string | false; // raison de le suggérer maintenant
  fill: (c: Ctx) => { content: Content; caption: string };
  tags: string[];
  approval?: string; // accord nécessaire en plus de la direction
}

export const GOALS: Record<Goal, { label: string; color: string }> = {
  credibilite: { label: 'Crédibilité', color: '#075697' },
  transparence: { label: 'Transparence', color: '#17653f' },
  pedagogie: { label: 'Pédagogie', color: '#b5532a' },
  recrutement: { label: 'Recrutement', color: '#6e4a7e' },
};

export function buildCtx(points: GeoPoint[], campaigns: Campaign[], today = new Date()): Ctx {
  const soil = points.filter((p) => p.kind === 'prelevement');
  const out = points.filter((p) => p.kind === 'affleurement');
  const m = MISSIONS[0];
  const done = m.planned.filter((n) => soil.some((p) => Math.hypot(n[0] - p.position.easting, n[1] - p.position.northing) < 20)).length;
  const last = soil.reduce((a, p) => Math.max(a, +new Date(p.collectedAt)), 0) || +today;
  const week = soil.filter((p) => last - +new Date(p.collectedAt) < 7 * 864e5).length;
  const rc = new Map<string, number>();
  out.forEach((p) => { const k = labelOf(ROCK_TYPES, p.outcrop?.rockType ?? ''); rc.set(k, (rc.get(k) ?? 0) + 1); });
  const depths = soil.map((p) => p.soil?.depthCm).filter((d): d is number => d != null);
  const sent = campaigns.flatMap((c) => c.recipients.filter((r) => r.sentAt));
  return {
    site: SITE.name,
    mission: m.name,
    pct: m.planned.length ? Math.round((done / m.planned.length) * 100) : 0,
    done,
    planned: m.planned.length,
    soil: soil.length,
    week,
    outcrops: out.length,
    rocks: [...rc.entries()].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n),
    teams: new Set(points.map((p) => p.team)).size,
    geologists: new Set(points.map((p) => p.geologist)).size,
    localities: new Set(sent.map((r) => r.locality)).size,
    messages: sent.length,
    validated: points.filter((p) => p.validation === 'validee').length,
    days: Math.max(1, Math.round((+today - +new Date(m.start)) / 864e5)),
    avgDepth: depths.length ? Math.round(depths.reduce((a, b) => a + b, 0) / depths.length) : 0,
    kg: Math.round(soil.reduce((a, p) => a + (p.soil?.weightKg ?? 0), 0)),
    today,
  };
}

const n = (x: number) => x.toLocaleString('fr-FR');
const MONTH = (d: Date) => d.toLocaleDateString('fr-FR', { month: 'long' });

/** Faits vérifiés, sans donnée confidentielle : servent quand le terrain est calme. */
export const FACTS = [
  { q: 'Pourquoi prélever le sol tous les 100 mètres ?', a: 'La roche cache ses indices sous des mètres d’altération. Une maille régulière de prélèvements de sol permet de repérer, sans trou dans la carte, les zones où certains éléments remontent en surface.' },
  { q: 'Les termitières, alliées des géologues ?', a: 'Les termites remontent des grains depuis plusieurs mètres de profondeur. En Afrique de l’Ouest, leurs monticules sont parfois prélevés pour lire ce qui se trouve sous la couverture.' },
  { q: 'D’où vient l’or de Côte d’Ivoire ?', a: 'Une grande partie du sous-sol ivoirien appartient au craton ouest-africain. Ses roches birimiennes, vieilles d’environ 2,1 milliards d’années, portent la plupart des gisements d’or de la région.' },
  { q: 'C’est quoi, une cuirasse latéritique ?', a: 'Une croûte dure, rouge et riche en fer, née de l’altération tropicale des roches pendant des millions d’années. On la reconnaît sur les plateaux, où elle protège le sol de l’érosion.' },
  { q: 'Pourquoi les géologues suivent-ils le quartz ?', a: 'Des fluides chauds ont circulé dans les fractures de la roche et y ont déposé du quartz. L’or voyage souvent avec eux : un filon de quartz est une piste, pas une garantie.' },
];

export const PRESETS: Preset[] = [
  {
    id: 'chiffre', label: 'Chiffre clé de la semaine', goal: 'credibilite', layout: 'chiffre', theme: 'nuit', nets: ['linkedin', 'facebook'],
    why: 'Un seul chiffre fort, facile à retenir et à partager.',
    trigger: (c) => c.week > 0 && `${c.week} échantillons cette semaine`,
    fill: (c) => ({
      content: { tag: 'Cette semaine sur le terrain', headline: `Permis ${c.site}`, figure: n(c.week), sub: 'échantillons de sol prélevés, tracés et vérifiés' },
      caption: `${n(c.week)} échantillons de sol prélevés cette semaine par nos ${c.teams} équipes sur le permis ${c.site}.\n\nDu trou au laboratoire, chaque sac garde sa référence et sa position, saisies sur tablette et vérifiées au siège le jour même.`,
    }),
    tags: ['#Exploration', '#Géologie', '#CôteDIvoire'],
  },
  {
    id: 'grille', label: 'Avancement de la mission', goal: 'credibilite', layout: 'grille', theme: 'nuit', nets: ['linkedin'],
    why: 'Montre la rigueur de la méthode sans dévoiler la carte.',
    trigger: (c) => c.pct > 0 && c.pct < 100 && `grille réalisée à ${c.pct} %`,
    fill: (c) => ({
      content: { tag: c.mission, headline: 'La grille avance, point par point', figure: `${c.pct} %`, sub: `${n(c.done)} points sur ${n(c.planned)} prévus`, done: c.done, total: c.planned },
      caption: `Campagne de géochimie sur le permis ${c.site} : ${c.pct} % de la grille de prélèvement est réalisée, après ${c.days} jours de terrain.\n\nUn point tous les 100 mètres, sans en oublier un : la régularité de la maille fait la qualité de la carte finale.`,
    }),
    tags: ['#Géochimie', '#Exploration', '#Méthode'],
  },
  {
    id: 'jalon', label: 'Jalon atteint', goal: 'credibilite', layout: 'chiffre', theme: 'soleil', nets: ['linkedin', 'instagram'],
    why: 'Une étape franchie se célèbre : c’est le post le plus partagé par l’équipe.',
    trigger: (c) => c.pct >= 25 && `cap des ${Math.floor(c.pct / 25) * 25} % franchi`,
    fill: (c) => {
      const cap = Math.max(25, Math.floor(c.pct / 25) * 25);
      return {
        content: { tag: 'Étape franchie', headline: cap >= 100 ? 'Grille terminée !' : `Cap des ${cap} % franchi`, figure: `${cap} %`, sub: `de la campagne de géochimie ${c.site}` },
        caption: `${cap >= 100 ? 'La grille est terminée' : `Cap des ${cap} % franchi`} sur la campagne de géochimie du permis ${c.site}. Merci à nos équipes de terrain, et aux localités qui les accueillent.`,
      };
    },
    tags: ['#Exploration', '#Équipe', '#CôteDIvoire'],
  },
  {
    id: 'bilan', label: 'Bilan du mois', goal: 'credibilite', layout: 'mosaique', theme: 'papier', nets: ['linkedin', 'facebook'],
    why: 'Le rendez-vous régulier qui installe la marque.',
    trigger: (c) => c.today.getDate() >= 24 && `fin ${MONTH(c.today)}`,
    fill: (c) => ({
      content: {
        tag: `Bilan de ${MONTH(c.today)}`, headline: 'Un mois sur le terrain',
        items: [
          { k: 'échantillons de sol', v: n(c.soil) },
          { k: 'affleurements décrits', v: n(c.outcrops) },
          { k: 'localités informées', v: n(c.localities) },
          { k: 'fiches papier ressaisies', v: '0' },
        ],
      },
      caption: `Notre mois de ${MONTH(c.today)} en quatre chiffres : ${n(c.soil)} échantillons de sol, ${n(c.outcrops)} affleurements décrits, ${n(c.localities)} localités informées avant chaque passage, et plus aucune fiche papier à ressaisir.`,
    }),
    tags: ['#Bilan', '#Exploration', '#Géologie'],
  },
  {
    id: 'numerique', label: 'Le terrain passe au numérique', goal: 'credibilite', layout: 'mosaique', theme: 'nuit', nets: ['linkedin'],
    why: 'Positionne LEA comme une société moderne et fiable.',
    fill: (c) => ({
      content: {
        tag: 'Innovation terrain', headline: 'Du terrain au siège, sans ressaisie',
        items: [
          { k: 'fiche papier ressaisie', v: '0' },
          { k: 'relevés validés au siège', v: n(c.validated) },
          { k: 'équipes équipées', v: n(c.teams) },
          { k: 'de réseau nécessaire', v: '0 barre' },
        ],
      },
      caption: `Nos géologues remplissent désormais leurs fiches sur tablette, même sans réseau. Les relevés arrivent au siège sans ressaisie : ${n(c.validated)} déjà validés, avec moins d’erreurs et plus de temps pour la géologie.`,
    }),
    tags: ['#Innovation', '#Numérique', '#Mines'],
  },
  {
    id: 'localites', label: 'On vous prévient avant de passer', goal: 'transparence', layout: 'chiffre', theme: 'terre', nets: ['facebook'],
    why: 'La confiance des localités se construit en public.',
    trigger: (c) => c.localities > 0 && `${c.localities} localités prévenues`,
    fill: (c) => ({
      content: { tag: 'Avec les localités', headline: 'Informer avant de prospecter', figure: n(c.localities), sub: 'localités prévenues avant le passage des équipes' },
      caption: `Avant chaque passage d’équipe, les chefs et les relais des localités voisines du permis sont prévenus par WhatsApp, par écrit ou en note vocale dans leur langue.\n\nCe mois-ci, ${n(c.localities)} localités ont été informées. Les trous de prélèvement sont rebouchés le jour même.`,
    }),
    tags: ['#Communauté', '#Transparence', '#CôteDIvoire'],
  },
  {
    id: 'rencontre', label: 'Rencontre communautaire', goal: 'transparence', layout: 'photo', theme: 'terre', nets: ['facebook'],
    why: 'Une photo de vraie rencontre vaut plus que dix chiffres.',
    approval: 'Accord des personnes visibles sur la photo',
    fill: () => ({
      content: { tag: 'Rencontre', headline: 'Merci pour votre accueil', sub: 'Échange avec la chefferie avant le début des travaux', figure: '' },
      caption: 'Avant de commencer les travaux, notre équipe a rencontré la chefferie et les responsables de la localité pour présenter la campagne, son calendrier et répondre aux questions.\n\nMerci pour votre accueil.',
    }),
    tags: ['#Communauté', '#Dialogue'],
  },
  {
    id: 'etapes', label: 'Les étapes d’une exploration', goal: 'pedagogie', layout: 'etapes', theme: 'papier', nets: ['linkedin', 'instagram', 'facebook'],
    why: 'Explique où en est le projet, sans promettre une mine.',
    fill: (c) => ({
      content: {
        tag: 'Comprendre l’exploration', headline: 'Où en est le permis ' + c.site + ' ?',
        steps: ['Cartographie', 'Prélèvements', 'Laboratoire', 'Interprétation', 'Décision'],
        active: c.pct >= 100 ? 2 : 1,
      },
      caption: `Une exploration minière, c’est d’abord des années de mesures. Sur le permis ${c.site}, la cartographie est faite et les prélèvements de sol sont en cours. Viendront ensuite le laboratoire, l’interprétation, puis la décision.\n\nExplorer ne veut pas dire exploiter : la plupart des permis ne deviennent jamais des mines.`,
    }),
    tags: ['#Exploration', '#Géologie', '#Pédagogie'],
  },
  {
    id: 'saviez', label: 'Le saviez-vous ?', goal: 'pedagogie', layout: 'question', theme: 'soleil', nets: ['instagram', 'facebook'],
    why: 'Toujours disponible, même quand le terrain est calme.',
    fill: (c) => {
      const f = FACTS[c.today.getDate() % FACTS.length];
      return { content: { tag: 'Le saviez-vous ?', headline: f.q, body: f.a }, caption: `${f.q}\n\n${f.a}` };
    },
    tags: ['#LeSaviezVous', '#Géologie', '#Science'],
  },
  {
    id: 'roche', label: 'La roche du mois', goal: 'pedagogie', layout: 'fiche', theme: 'terre', nets: ['instagram'],
    why: 'Rend la géologie concrète et visuelle.',
    trigger: (c) => c.outcrops > 0 && `${c.outcrops} affleurements décrits`,
    fill: (c) => {
      const r = c.rocks[0]?.label ?? 'Granite';
      const info = ROCKS[r] ?? ROCKS.Granite;
      return {
        content: { tag: 'La roche du mois', headline: r, body: info.body, items: info.items },
        caption: `${r} : ${info.body}\n\nC’est la roche que nos géologues ont le plus décrite ce mois-ci sur le terrain.`,
      };
    },
    tags: ['#Géologie', '#Roches', '#Minéralogie'],
  },
  {
    id: 'journee', label: 'Une journée sur le terrain', goal: 'recrutement', layout: 'photo', theme: 'nuit', nets: ['instagram', 'linkedin'],
    why: 'Donne envie de rejoindre les équipes.',
    fill: (c) => ({
      content: { tag: 'Une journée avec nos équipes', headline: 'Lever 6 h, tablette chargée', figure: `${c.avgDepth} cm`, sub: 'profondeur moyenne d’un prélèvement' },
      caption: `Départ au lever du jour, tablette chargée, tarière sur l’épaule. Une journée de prélèvements, c’est des kilomètres de marche et un point tous les 100 mètres, à ${c.avgDepth} cm de profondeur en moyenne.\n\nVous êtes géologue ou étudiant en géosciences ? Écrivez-nous.`,
    }),
    tags: ['#Géologue', '#Recrutement', '#Terrain'],
  },
  {
    id: 'portrait', label: 'Portrait de géologue', goal: 'recrutement', layout: 'citation', theme: 'papier', nets: ['linkedin', 'instagram'],
    why: 'Les visages font les meilleurs posts LinkedIn.',
    approval: 'Accord écrit de la personne',
    fill: () => ({
      content: { tag: 'Portrait', headline: 'Sur le terrain, chaque mesure compte. Une erreur de saisie, c’est une semaine perdue.', author: 'Prénom N.', role: 'Géologue de terrain, équipe E2' },
      caption: 'Rencontre avec Prénom N., géologue de terrain chez LEA.\n\n« Sur le terrain, chaque mesure compte. »',
    }),
    tags: ['#Portrait', '#Géologue', '#Carrière'],
  },
  {
    id: 'orpaillage', label: 'Orpaillage : comprendre les risques', goal: 'pedagogie', layout: 'fiche', theme: 'nuit', nets: ['facebook'],
    why: 'Information utile pour les localités, alignée avec HeriTech.',
    fill: () => ({
      content: {
        tag: 'Prévention', glyph: 'goutte', headline: 'Le mercure ne part pas avec l’or',
        body: 'Utilisé pour amalgamer l’or, le mercure reste dans l’eau et les sols pendant des années et s’accumule dans les poissons.',
        items: [{ k: 'Eau', v: 'rivières et puits contaminés' }, { k: 'Santé', v: 'atteintes nerveuses, surtout chez l’enfant' }, { k: 'Sols', v: 'terres agricoles abîmées' }],
      },
      caption: 'Le mercure utilisé pour récupérer l’or ne disparaît pas. Il reste dans l’eau et dans les sols, et s’accumule dans les poissons que l’on mange.\n\nProtégeons nos rivières et nos enfants.',
    }),
    tags: ['#Santé', '#Environnement', '#CôteDIvoire'],
  },
];

const ROCKS: Record<string, { body: string; items: { k: string; v: string }[] }> = {
  Granite: { body: 'Roche née du refroidissement lent d’un magma en profondeur : on y voit des cristaux à l’œil nu.', items: [{ k: 'Famille', v: 'Magmatique' }, { k: 'Minéraux', v: 'Quartz, feldspath, mica' }, { k: 'Âge ici', v: 'Environ 2 milliards d’années' }] },
  Granodiorite: { body: 'Cousine du granite, un peu plus sombre, très répandue dans le socle ouest-africain.', items: [{ k: 'Famille', v: 'Magmatique' }, { k: 'Minéraux', v: 'Plagioclase, quartz, amphibole' }, { k: 'Indice', v: 'Grain moyen, tacheté' }] },
  Schiste: { body: 'Roche feuilletée, transformée par la pression et la chaleur. Elle se débite en plaques.', items: [{ k: 'Famille', v: 'Métamorphique' }, { k: 'Aspect', v: 'Feuillets brillants' }, { k: 'Indice', v: 'Se casse en plaquettes' }] },
  'Basalte, roche verte': { body: 'Ancienne lave transformée, verte et dure. Les ceintures de roches vertes sont des zones très étudiées en exploration.', items: [{ k: 'Famille', v: 'Volcanique transformée' }, { k: 'Couleur', v: 'Vert sombre' }, { k: 'Indice', v: 'Dure et dense' }] },
  'Filon de quartz': { body: 'Une fracture de la roche remplie de quartz par des fluides chauds. Une piste classique pour les géologues.', items: [{ k: 'Famille', v: 'Remplissage de fracture' }, { k: 'Couleur', v: 'Blanc laiteux' }, { k: 'Indice', v: 'Raye le verre' }] },
  'Cuirasse latéritique': { body: 'Croûte rouge riche en fer, formée par des millions d’années d’altération tropicale.', items: [{ k: 'Famille', v: 'Altération' }, { k: 'Couleur', v: 'Rouge à brun' }, { k: 'Où', v: 'Sommet des plateaux' }] },
  Grès: { body: 'Sable ancien devenu roche, grain après grain, au fond d’anciens cours d’eau ou de mers.', items: [{ k: 'Famille', v: 'Sédimentaire' }, { k: 'Grain', v: 'Sableux, rugueux' }, { k: 'Indice', v: 'Laisse du sable au doigt' }] },
  Sédimentaire: { body: 'Roche formée par l’accumulation de dépôts, couche après couche.', items: [{ k: 'Famille', v: 'Sédimentaire' }, { k: 'Aspect', v: 'En couches' }, { k: 'Indice', v: 'Peut contenir des fossiles' }] },
};

/** Données à ne jamais publier : coordonnées, références, noms, teneurs. */
export function risks(text: string): string[] {
  return [
    /\b\d{6}\b/.test(text) && 'Un nombre à 6 chiffres : peut-être une coordonnée UTM.',
    /\b[A-Z]{3}-[A-Z]-\d+/.test(text) && 'Une référence d’échantillon.',
    /(Koffi|Yao|Traoré|N’Guessan|Kouamé)/.test(text) && 'Le nom d’une personne : demandez son accord.',
    /(g\/t|ppm|ppb|teneur|once)/i.test(text) && 'Il est question de teneurs : réservé, à faire valider par la direction.',
    /(\d+[.,]\d+\s*°|\b[0-9]{1,2}°\s*[0-9]{1,2}['’])/.test(text) && 'Une position GPS.',
  ].filter(Boolean) as string[];
}
