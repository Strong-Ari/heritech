export type PointKind = 'prelevement' | 'affleurement';

/** Sync status of a record on the tablet. */
export type SyncStatus = 'brouillon' | 'a_synchroniser' | 'envoyee' | 'conflit';

/** Validation status decided by the supervisor (RG9). */
export type ValidationStatus = 'en_attente' | 'validee' | 'a_corriger';

export type GpsSource = 'tablette' | 'gps_lea' | 'gpx';

export interface Position {
  lat: number;
  lon: number;
  easting: number; // UTM 30N
  northing: number;
  rl: number | null; // altitude (m)
  accuracy: number | null; // metres, null when typed from a handheld GPS
  source: GpsSource;
  wptId?: string; // waypoint id from LEA's Garmin
}

export interface SoilSample {
  sampleNo: string;
  downSlope: string; // N, NE, E...
  weightKg: number | null;
  depthCm: number | null;
  colour: string; // LEA colour code
  soilType: string;
  moist: string;
  quartz: string;
  oc: boolean; // outcrop
  sc: boolean; // subcrop
  ox: boolean; // oxides
  regolith: string;
  landscape: string;
  vegetation: string; // LEA land-use code
  vegetationDetail: string;
  termiteria: boolean;
}

export interface Outcrop {
  rockType: string;
  strike: number | null;
  dip: number | null;
  nature: string;
}

export interface GeoPoint {
  id: string; // UUID created on the tablet
  reference: string; // GPS WPT ID (soil) or Sampling ID (outcrop)
  kind: PointKind;
  missionId: string;
  siteId: string;
  team: string;
  geologist: string;
  collectedAt: string; // ISO
  position: Position;
  soil?: SoilSample;
  outcrop?: Outcrop;
  comment: string;
  photos: string[]; // file uris
  duplicateOf?: string | null; // reference of the nearby point
  duplicateReason?: string | null;
  scanSource?: string | null; // uri of the scanned paper sheet
  version: number;
  sync: SyncStatus;
  validation: ValidationStatus;
  supervisorComment?: string | null;
  updatedAt: string;
}

export interface Site {
  id: string;
  name: string;
  permitNo: string;
  /** Permit outline in UTM 30N (easting, northing), closed ring. */
  outline: [number, number][];
  stripped: [number, number][]; // zone déjà décapée
  lowland: [number, number][]; // espace bas-fond restant
  zoneCode: string; // used in sample numbers, e.g. ANT
}

export interface Mission {
  id: string;
  siteId: string;
  name: string;
  team: string;
  type: 'cartographie' | 'geochimie';
  start: string;
  end: string;
  gridSpacing: number; // metres
  planned: [number, number][]; // planned grid nodes (UTM)
}

export interface AuditEntry {
  id: string;
  pointId: string;
  action: 'creation' | 'modification' | 'suppression' | 'synchronisation' | 'validation';
  at: string;
  device: string;
  before: string | null;
  after: string | null;
}
