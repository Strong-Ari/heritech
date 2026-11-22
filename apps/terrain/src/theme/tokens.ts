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
  ground: '#F2F4F7',
  rule: '#D8DEE5',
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
  display: 'KronaOne_400Regular',
  body: 'KumbhSans_400Regular',
  medium: 'KumbhSans_500Medium',
  semibold: 'KumbhSans_600SemiBold',
  bold: 'KumbhSans_700Bold',
} as const;

/** Type scale (dp). Body never below 17 on the tablet; field labels 15 minimum. */
export const type = {
  hero: 34,
  title: 24,
  heading: 20,
  body: 18,
  small: 16,
  label: 15,
  numeral: 30,
} as const;

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32, huge: 48 } as const;

/** Moderate radii so that cards and buttons read as things you can press. */
export const radius = { input: 6, block: 8, sheet: 12, round: 999 } as const;

/** Raised surfaces: what floats above the map or can be pressed. */
export const shadow = {
  card: { shadowColor: '#0D1B2A', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  float: { shadowColor: '#0D1B2A', shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 8 },
} as const;

/** Touch targets sized for gloves and sweaty fingers. */
export const touch = { min: 52, large: 58 } as const;
