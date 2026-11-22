/**
 * Code lists used on LEA's paper log sheets.
 * `official: true` lists were copied from LEA's code sheet (immersion photos).
 * The others are standard field codes proposed by the team, to be confirmed by LEA.
 * Every list can be replaced at runtime by importing a CSV (see services/importers).
 */
export interface Code {
  code: string;
  fr: string;
  en: string;
  swatch?: string; // display colour for colour codes
}

export interface CodeList {
  key: string;
  title: string;
  official: boolean;
  items: Code[];
}

export const COLOURS: CodeList = {
  key: 'colour',
  title: 'Couleur',
  official: true,
  items: [
    { code: 'BCK', fr: 'Noir', en: 'Black', swatch: '#1E1B18' },
    { code: 'BGE', fr: 'Beige', en: 'Beige', swatch: '#D8C3A0' },
    { code: 'BRW', fr: 'Brun', en: 'Brown', swatch: '#7A4E2D' },
    { code: 'CRM', fr: 'Crème', en: 'Cream', swatch: '#F1E6C8' },
    { code: 'GRN', fr: 'Vert', en: 'Green', swatch: '#6E8B4E' },
    { code: 'GRY', fr: 'Gris', en: 'Grey', swatch: '#9A9A94' },
    { code: 'ORG', fr: 'Orange', en: 'Orange', swatch: '#D9782D' },
    { code: 'PNK', fr: 'Rose', en: 'Pink', swatch: '#D99A9A' },
    { code: 'RED', fr: 'Rouge', en: 'Red', swatch: '#A8322A' },
    { code: 'VLT', fr: 'Violet', en: 'Violet', swatch: '#6E4A7E' },
    { code: 'WHT', fr: 'Blanc', en: 'White', swatch: '#F7F6F2' },
    { code: 'YLW', fr: 'Jaune', en: 'Yellow', swatch: '#E3C04A' },
    { code: 'BRWRED', fr: 'Brun-rouge', en: 'Brown-red', swatch: '#8C3B23' },
    { code: 'MAV', fr: 'Mauve-violet', en: 'Mauve-violet', swatch: '#8E6A8C' },
    { code: 'BGEYLW', fr: 'Beige-jaune', en: 'Beige-yellow', swatch: '#DCC27C' },
    { code: 'GRYBCK', fr: 'Gris-noirâtre', en: 'Grey-blackish', swatch: '#4A4A46' },
  ],
};

export const LAND_USE: CodeList = {
  key: 'vegetation',
  title: 'Occupation du terrain',
  official: true,
  items: [
    { code: 'PFST', fr: 'Forêt primaire', en: 'Primary forest' },
    { code: 'SFST', fr: 'Forêt secondaire', en: 'Secondary forest' },
    { code: 'TSV', fr: 'Savane arborée', en: 'Tree savanna' },
    { code: 'GSV', fr: 'Savane herbeuse', en: 'Grassy savanna' },
    { code: 'CRP', fr: 'Culture (préciser)', en: 'Crop (specify)' },
    { code: 'FLD', fr: 'Terre en friche', en: 'Fallow land' },
    { code: 'OWK', fr: "Champ d'orpaillage", en: 'Orpailleurs workings' },
    { code: 'URB', fr: 'Zone habitée', en: 'Urban zone' },
  ],
};

export const SLOPE_DIRECTIONS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'] as const;
export const SLOPE_FLAT = 'PLAT';

export const REGOLITH: CodeList = {
  key: 'regolith',
  title: 'Régime du régolithe',
  official: false,
  items: [
    { code: 'R', fr: 'Résiduel', en: 'Residual' },
    { code: 'E', fr: 'Érosionnel', en: 'Erosional' },
    { code: 'D', fr: 'Dépositionnel', en: 'Depositional' },
  ],
};

export const LANDSCAPE: CodeList = {
  key: 'landscape',
  title: 'Position dans le paysage',
  official: false,
  items: [
    { code: 'CRT', fr: 'Crête, sommet', en: 'Crest' },
    { code: 'PLT', fr: 'Plateau', en: 'Plateau' },
    { code: 'HVS', fr: 'Haut de versant', en: 'Upper slope' },
    { code: 'MVS', fr: 'Mi-versant', en: 'Mid slope' },
    { code: 'BVS', fr: 'Bas de versant', en: 'Lower slope' },
    { code: 'BFD', fr: 'Bas-fond', en: 'Valley floor' },
    { code: 'DRN', fr: 'Axe de drainage', en: 'Drainage line' },
  ],
};

export const SOIL_TYPES: CodeList = {
  key: 'soilType',
  title: 'Type de sol',
  official: false,
  items: [
    { code: 'GRV', fr: 'Graveleux', en: 'Gravel' },
    { code: 'LAT', fr: 'Latéritique', en: 'Lateritic' },
    { code: 'CLY', fr: 'Argileux', en: 'Clay' },
    { code: 'SLT', fr: 'Limoneux', en: 'Silt' },
    { code: 'SND', fr: 'Sableux', en: 'Sand' },
    { code: 'SAP', fr: 'Saprolite', en: 'Saprolite' },
  ],
};

export const MOISTURE: CodeList = {
  key: 'moist',
  title: 'Humidité',
  official: false,
  items: [
    { code: 'DRY', fr: 'Sec', en: 'Dry' },
    { code: 'MST', fr: 'Humide', en: 'Moist' },
    { code: 'WET', fr: 'Mouillé', en: 'Wet' },
  ],
};

export const QUARTZ: CodeList = {
  key: 'quartz',
  title: 'Quartz',
  official: false,
  items: [
    { code: '0', fr: 'Absent', en: 'None' },
    { code: 'TR', fr: 'Traces (< 5 %)', en: 'Trace' },
    { code: 'P', fr: 'Peu (5 à 20 %)', en: 'Few' },
    { code: 'A', fr: 'Abondant (> 20 %)', en: 'Abundant' },
  ],
};

export const ROCK_TYPES: CodeList = {
  key: 'rockType',
  title: 'Type de roche',
  official: false,
  items: [
    { code: 'SED', fr: 'Sédimentaire', en: 'Sedimentary' },
    { code: 'GRN', fr: 'Granite', en: 'Granite' },
    { code: 'GRD', fr: 'Granodiorite', en: 'Granodiorite' },
    { code: 'SCH', fr: 'Schiste', en: 'Schist' },
    { code: 'GRS', fr: 'Grès', en: 'Sandstone' },
    { code: 'BAS', fr: 'Basalte, roche verte', en: 'Basalt, greenstone' },
    { code: 'QTZ', fr: 'Filon de quartz', en: 'Quartz vein' },
    { code: 'CUI', fr: 'Cuirasse latéritique', en: 'Lateritic duricrust' },
  ],
};

export const ALL_LISTS = [COLOURS, LAND_USE, REGOLITH, LANDSCAPE, SOIL_TYPES, MOISTURE, QUARTZ, ROCK_TYPES];

export function labelOf(list: CodeList, code: string): string {
  const it = list.items.find((i) => i.code === code);
  return it ? it.fr : code;
}
