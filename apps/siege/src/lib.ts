import type { GeoPoint } from '@/domain/types';
import { COLOURS, LAND_USE, LANDSCAPE, MOISTURE, QUARTZ, REGOLITH, ROCK_TYPES, SOIL_TYPES, labelOf } from '@/domain/codes';

/** Records the HQ actually has: those already synchronised by a tablet. */
export const received = (points: GeoPoint[]) => points.filter((p) => p.sync !== 'a_synchroniser' && p.sync !== 'brouillon');

export const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR');
export const day = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
export const dateTime = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export const STATUS_LABEL = { valid: 'Validée', sent: 'À valider', local: 'Sur la tablette', fix: 'À corriger' } as const;

export function summary(p: GeoPoint) {
  if (p.kind === 'prelevement') return `Sol ${labelOf(COLOURS, p.soil?.colour ?? '').toLowerCase()}, ${p.soil?.depthCm ?? '?'} cm`;
  return `${labelOf(ROCK_TYPES, p.outcrop?.rockType ?? '')}, ${p.outcrop?.strike ?? '?'}° / ${p.outcrop?.dip ?? '?'}°`;
}

/** Fields in the order of LEA's paper sheet. */
export function sheetRows(p: GeoPoint): [string, string, string][] {
  const c = (list: any, v?: string) => (v ? `${v}, ${labelOf(list, v)}` : '—');
  const base: [string, string, string][] = [
    ['GPS WPT ID', 'Waypoint', p.position.wptId || p.reference],
    ['Easting', 'Est', fmtCoord(p.position.easting)],
    ['Northing', 'Nord', fmtCoord(p.position.northing)],
    ['RL (m)', 'Altitude', p.position.rl != null ? `${Math.round(p.position.rl)} m` : '—'],
  ];
  if (p.kind === 'prelevement' && p.soil) {
    const s = p.soil;
    return [
      ...base,
      ['Down slope direction', 'Sens de la pente', s.downSlope || '—'],
      ['Sample N°', 'Échantillon', s.sampleNo],
      ['Weight (kg)', 'Poids', s.weightKg != null ? `${s.weightKg} kg` : '—'],
      ['Depth (cm)', 'Profondeur', s.depthCm != null ? `${s.depthCm} cm` : '—'],
      ['Colour', 'Couleur', c(COLOURS, s.colour)],
      ['Type', 'Type de sol', c(SOIL_TYPES, s.soilType)],
      ['Moist', 'Humidité', c(MOISTURE, s.moist)],
      ['Quartz', 'Quartz', c(QUARTZ, s.quartz)],
      ['O/C, S/C, OX', 'Géologie', [s.oc && 'O/C', s.sc && 'S/C', s.ox && 'OX'].filter(Boolean).join(', ') || '—'],
      ['Regolith regime', 'Régolithe', c(REGOLITH, s.regolith)],
      ['Landscape location', 'Paysage', c(LANDSCAPE, s.landscape)],
      ['Vegetation', 'Végétation', c(LAND_USE, s.vegetation)],
      ['Termiteria', 'Termitière', s.termiteria ? 'Oui' : 'Non'],
      ['Comments', 'Commentaire', p.comment || '—'],
    ];
  }
  const o = p.outcrop;
  return [...base, ['Rock Type', 'Roche', c(ROCK_TYPES, o?.rockType)], ['Strike', 'Direction', o?.strike != null ? `${o.strike}°` : '—'], ['Dip', 'Pendage', o?.dip != null ? `${o.dip}°` : '—'], ['Nature', 'Nature', o?.nature || '—'], ['Comment', 'Commentaire', p.comment || '—']];
}

export const fmtCoord = (v: number) => String(Math.round(v));

export function download(name: string, content: string | Blob, type = 'text/plain') {
  const blob = typeof content === 'string' ? new Blob([content], { type }) : content;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function csv(rows: (string | number | null | undefined)[][]) {
  return '﻿' + rows.map((r) => r.map((c) => { const s = c == null ? '' : String(c); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(';')).join('\n');
}

/** Numéro saisi (« 07 00 00 00 01 », « +225 07… ») -> format international sans « + », ou null s'il est invalide. */
export function normalizePhone(v: string): string | null {
  let d = v.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  else if (d.length === 10 && d.startsWith('0')) d = '225' + d; // Côte d'Ivoire
  return d.length >= 8 && d.length <= 15 ? d : null;
}

/** 2250700000001 -> +225 07 00 00 00 01 */
export function formatPhone(d: string): string {
  if (d.startsWith('225') && d.length === 13) return '+225 ' + (d.slice(3).match(/.{2}/g) ?? []).join(' ');
  return '+' + d;
}

/** Ouvre WhatsApp avec le message déjà écrit pour cette personne. */
export const waLink = (phone: string, text: string) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
