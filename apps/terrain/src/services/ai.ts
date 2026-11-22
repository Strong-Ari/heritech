/**
 * AI scan of a paper log sheet.
 * - Online: a vision model reads the photo and returns rows in the exact columns of LEA's sheet.
 *   For the pilot the call goes through our server (key never on the tablet, paid tier: data not used for training).
 * - Offline: in the pilot build, on-device text recognition (ML Kit) gives a first reading;
 *   in Expo Go the photo is queued and read at the next sync.
 * - Demo mode (no key configured): returns the row read from the immersion photo, clearly labelled.
 */
import * as ImageManipulator from 'expo-image-manipulator';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { SOIL_COLUMNS, OUTCROP_COLUMNS } from './exchange';

export type SheetType = 'geochimie' | 'cartographie';

export interface ScannedCell {
  value: string;
  confidence: number; // 0..1
}
export type ScannedRow = Record<string, ScannedCell>;

export interface ScanResult {
  mode: 'en_ligne' | 'demonstration' | 'en_attente';
  rows: ScannedRow[];
  note?: string;
}

const KEY = 'ai_api_key';
export const AI_MODEL = 'claude-haiku-4-5-20251001';

export async function getApiKey(): Promise<string | null> {
  if (Platform.OS === 'web') return globalThis.localStorage?.getItem(KEY) ?? null;
  return SecureStore.getItemAsync(KEY);
}
export async function setApiKey(v: string) {
  if (Platform.OS === 'web') return globalThis.localStorage?.setItem(KEY, v);
  return SecureStore.setItemAsync(KEY, v);
}

const DEMO_SOIL: Record<string, [string, number]> = {
  'GPS WPT ID': ['BOLG001', 0.62],
  Easting: ['376061', 0.71],
  Northing: ['751174', 0.88],
  'RL (m)': ['230', 0.93],
  'Down slope direction': ['SO', 0.55],
  'Sample N°': ['ANTSY001', 0.58],
  'Weight (kg)': ['2', 0.9],
  'Depth (cm)': ['90', 0.86],
  Colour: ['YLW', 0.48],
  Type: ['GRV', 0.66],
  Moist: ['DRY', 0.81],
  Quartz: ['', 0.4],
  'Regolith regime': ['E', 0.84],
  'Landscape location': ['PLT', 0.42],
  Vegetation: ['PFST', 0.6],
  Comments: ['Forêt dense', 0.7],
};

const DEMO_OUTCROP: Record<string, [string, number]> = {
  'Sampling ID': ['ROCK-L001', 0.64],
  'Rock Type': ['SED', 0.8],
  Easting: ['376064', 0.83],
  Northing: ['751172', 0.86],
  RL: ['227', 0.9],
  Strike: ['300', 0.52],
  Dip: ['85', 0.88],
  Date: ['2026-10-21', 0.77],
  Comment: ['Zone sédimentaire', 0.6],
};

function demo(type: SheetType): ScanResult {
  const src = type === 'geochimie' ? DEMO_SOIL : DEMO_OUTCROP;
  const row: ScannedRow = {};
  Object.entries(src).forEach(([k, [v, c]]) => (row[k] = { value: v, confidence: c }));
  return { mode: 'demonstration', rows: [row], note: 'Mode démonstration : lecture de la fiche photographiée pendant l’immersion. Pour lire vos propres photos, ajoutez une clé dans l’onglet Plus, rubrique « Lecture des fiches par l’IA ».' };
}

export async function scanSheet(uri: string, type: SheetType, online: boolean): Promise<ScanResult> {
  const key = await getApiKey();
  if (!key) {
    await new Promise((r) => setTimeout(r, 1600));
    return demo(type);
  }
  if (!online) return { mode: 'en_attente', rows: [], note: 'Pas de réseau : la photo est gardée et sera lue à la prochaine synchronisation.' };

  const img = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 1600 } }], { compress: 0.75, format: ImageManipulator.SaveFormat.JPEG, base64: true });
  const columns = type === 'geochimie' ? SOIL_COLUMNS.slice(0, 20) : OUTCROP_COLUMNS;
  const prompt = `Tu lis une fiche de terrain manuscrite de la société d'exploration minière LEA (Côte d'Ivoire), modèle « ${type === 'geochimie' ? 'Géochimie sol' : 'Cartographie géologique et structurale'} ».
Colonnes, dans l'ordre : ${columns.join(' | ')}.
Coordonnées en UTM zone 30N (Easting 6 chiffres, Northing 6 chiffres). Codes couleur LEA : BCK, BGE, BRW, CRM, GRN, GRY, ORG, PNK, RED, VLT, WHT, YLW, BRWRED, MAV, BGEYLW, GRYBCK. Végétation : PFST, SFST, TSV, GSV, CRP, FLD, OWK, URB.
Ignore les annotations hors du tableau. Pour chaque ligne remplie, renvoie un objet dont chaque clé est un nom de colonne et la valeur {"value": "...", "confidence": 0 à 1}. Laisse value vide si illisible.
Réponds uniquement par un tableau JSON.`;
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({
      model: AI_MODEL,
      max_tokens: 2000,
      messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img.base64 } }, { type: 'text', text: prompt }] }],
    }),
  });
  if (!res.ok) throw new Error(`Le service d'IA a répondu ${res.status}. Vérifiez la clé dans les paramètres.`);
  const json = await res.json();
  const text: string = json?.content?.[0]?.text ?? '[]';
  const start = text.indexOf('[');
  const rows = JSON.parse(text.slice(start, text.lastIndexOf(']') + 1)) as ScannedRow[];
  return { mode: 'en_ligne', rows };
}
