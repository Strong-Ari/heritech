/**
 * HeriTech Terrain — design tokens.
 *
 * Built from LEA's own identity (yellow oval logo, blue accents, black and white)
 * and from the field: survey flagging tape, topographic paper, laterite soil.
 * Pure black ink on white for legibility in full sun.
 */
export const color = {
  // LEA charter (laguneexplorationafrique.net): black frame, LEA blue, LEA yellow, white
  night: '#0D0D0D', // header and tab bar, like LEA's site header and footer
  nightSoft: '#1E2124', // raised surfaces on night
  nightLine: '#33383D',
  onNight: '#FFFFFF',
  onNightSoft: 'rgba(255,255,255,0.68)',

  // Yellow of the LEA logo. Accent only (active tab, pending badge), never large surfaces.
  tape: '#FFC800',
  tapeDeep: '#E0AE00',
  tapeTint: '#FFF6D6',
  lea: '#075697', // LEA blue: brand, headings, selection
  leaDeep: '#053F70',
  leaTint: '#E5EEF6',

  ink: '#0D0D0D',
  inkSoft: '#44505C',
  inkMute: '#6B7682',
  paper: '#FFFFFF',
  ground: '#F4F6F9',
  rule: '#E3E8EE',
  ruleStrong: '#9BA6B2',

  // Field states (always paired with an icon and words)
  laterite: '#B23A1E',
  lateriteTint: '#F9E6E0',
  forest: '#1F6B45',
  forestTint: '#E2F1E8',
  pending: '#55606B', // waiting to sync: neutral grey, not alarming

  // Map
  mapGround: '#F6F7F4',
  mapContour: '#DCDCCF',
  mapGrid: '#C3CDD8',
  permit: '#075697',
  stripped: '#3E8E5B',
  lowland: '#C0563B',
} as const;

export const font = {
  // Titres en Kumbh Sans gras : lisible, compact, sans la largeur de Krona One qui alourdissait l'écran
  display: 'KumbhSans_700Bold',
  body: 'KumbhSans_400Regular',
  medium: 'KumbhSans_500Medium',
  semibold: 'KumbhSans_600SemiBold',
  bold: 'KumbhSans_700Bold',
} as const;

/** Échelle typographique (dp) : plus sobre, le corps reste lisible en plein soleil. */
export const type = {
  hero: 28,
  title: 22,
  heading: 17,
  body: 16,
  small: 14,
  label: 14,
  numeral: 26,
} as const;

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32, huge: 48 } as const;

/** Moderate radii so that cards and buttons read as things you can press. */
export const radius = { input: 12, block: 14, sheet: 18, round: 999 } as const;

/** Raised surfaces: what floats above the map or can be pressed. */
export const shadow = {
  card: { shadowColor: '#0D1B2A', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  float: { shadowColor: '#0D1B2A', shadowOpacity: 0.16, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
} as const;

/** Cibles tactiles : 48 dp suffisent avec des gants, sans boutons démesurés. */
export const touch = { min: 48, large: 52 } as const;
