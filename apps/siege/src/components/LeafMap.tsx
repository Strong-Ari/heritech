import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { GeoPoint, Site } from '@/domain/types';
import { toLatLon } from '@/domain/geo';
import type { Village } from '~/store';

export type Status = 'valid' | 'sent' | 'local' | 'fix';
export const statusOf = (p: GeoPoint): Status => (p.validation === 'a_corriger' ? 'fix' : p.validation === 'validee' ? 'valid' : p.sync === 'envoyee' ? 'sent' : 'local');
const COL: Record<Status, [string, string]> = { valid: ['#0B63B6', '#ffffff'], sent: ['#ffffff', '#0B63B6'], local: ['#FFC800', '#1b1b1b'], fix: ['#C0392B', '#ffffff'] };

const ll = (r: [number, number][]) => r.map(([e, n]) => { const p = toLatLon(e, n); return [p.lat, p.lon] as [number, number]; });

interface Props {
  site: Site;
  points: GeoPoint[];
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  villages?: Village[];
  selectedVillages?: string[];
  onVillage?: (id: string) => void;
  focus?: GeoPoint | null;
  base?: 'satellite' | 'plan';
  showPlanned?: [number, number][];
}

/** Satellite map of the permit, same symbols as the tablet app. */
export function LeafMap({ site, points, selectedId, onSelect, villages, selectedVillages = [], onVillage, focus, base = 'satellite', showPlanned }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layers = useRef<{ base?: L.Layer[]; data?: L.LayerGroup }>({});
  const fitted = useRef(false);

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: true, attributionControl: true, zoomSnap: 0.25 });
    m.attributionControl.setPrefix('');
    map.current = m;
    layers.current.data = L.layerGroup().addTo(m);
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
      fitted.current = false;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    layers.current.base?.forEach((l) => m.removeLayer(l));
    layers.current.base =
      base === 'satellite'
        ? [
            L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 18, maxZoom: 20, attribution: 'Imagerie Esri' }),
            L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 18, maxZoom: 20 }),
          ]
        : [L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 20, maxNativeZoom: 19, attribution: '© OpenStreetMap' })];
    layers.current.base.forEach((l) => (l as L.TileLayer).addTo(m).bringToBack());
  }, [base]);

  useEffect(() => {
    const m = map.current;
    const g = layers.current.data;
    if (!m || !g) return;
    g.clearLayers();
    const permit = L.polygon(ll(site.outline), { color: '#ffffff', weight: 4, opacity: 0.9, fill: false, interactive: false }).addTo(g);
    L.polygon(ll(site.outline), { color: '#0B63B6', weight: 2.5, fillColor: '#0B63B6', fillOpacity: 0.06, interactive: false }).addTo(g);
    L.polygon(ll(site.stripped), { color: '#7CDB9A', weight: 2, fillColor: '#2E9E5B', fillOpacity: 0.28, interactive: false }).addTo(g).bindTooltip('Zone décapée', { permanent: true, direction: 'center', className: 'map-lbl' });
    L.polygon(ll(site.lowland), { color: '#F3C47A', weight: 2, dashArray: '6 5', fillColor: '#B9853E', fillOpacity: 0.22, interactive: false }).addTo(g).bindTooltip('Bas-fond', { permanent: true, direction: 'center', className: 'map-lbl' });
    showPlanned?.forEach((c) => L.circleMarker(ll([c])[0], { radius: 2.5, color: '#fff', weight: 1.2, fill: false, opacity: 0.85, interactive: false }).addTo(g));

    points.forEach((p) => {
      const sel = p.id === selectedId;
      let mk: L.Layer;
      if (p.kind === 'affleurement') {
        const s = p.outcrop?.strike ?? 0;
        const svg = `<svg width="26" height="26" viewBox="-15 -15 30 30" style="transform:rotate(${s}deg);overflow:visible">${sel ? '<circle r="14" fill="rgba(255,255,255,.3)" stroke="#fff" stroke-width="2"/>' : ''}<g stroke="#fff" stroke-width="6" stroke-linecap="round"><line x1="0" y1="-11" x2="0" y2="11"/><line x1="0" y1="0" x2="7" y2="0"/></g><g stroke="#111" stroke-width="2.6" stroke-linecap="round"><line x1="0" y1="-11" x2="0" y2="11"/><line x1="0" y1="0" x2="7" y2="0"/></g></svg>`;
        mk = L.marker([p.position.lat, p.position.lon], { icon: L.divIcon({ className: '', html: svg, iconSize: [26, 26], iconAnchor: [13, 13] }), zIndexOffset: sel ? 1000 : 0 });
      } else {
        const [fill, ring] = COL[statusOf(p)];
        mk = L.circleMarker([p.position.lat, p.position.lon], { radius: sel ? 10 : 6, color: ring, weight: sel ? 3 : 2.2, fillColor: fill, fillOpacity: 1 });
      }
      (mk as L.Marker).bindTooltip(p.reference, { direction: 'top', offset: [0, -6] });
      if (onSelect) mk.on('click', (e) => { L.DomEvent.stopPropagation(e); onSelect(p.id); });
      mk.addTo(g);
    });

    villages?.forEach((v) => {
      const on = selectedVillages.includes(v.id);
      const html = `<div style="display:flex;align-items:center;gap:6px;transform:translate(-9px,-9px)"><div style="width:18px;height:18px;border-radius:4px;background:${on ? '#FFC800' : '#fff'};border:2px solid #0d0d0d;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div><span style="color:#fff;font-weight:700;font-size:13px;text-shadow:0 0 3px #000,0 0 6px #000;white-space:nowrap">${v.name}</span></div>`;
      const mk = L.marker([v.lat, v.lon], { icon: L.divIcon({ className: '', html, iconSize: [0, 0] }) });
      if (onVillage) mk.on('click', () => onVillage(v.id));
      mk.addTo(g);
    });

    if (!fitted.current) {
      fitted.current = true;
      if (focus) m.setView([focus.position.lat, focus.position.lon], 17);
      else if (villages?.length) m.fitBounds(L.latLngBounds([...villages.map((v) => [v.lat, v.lon] as [number, number]), ...ll(site.outline)]), { padding: [40, 40] });
      else m.fitBounds(permit.getBounds(), { padding: [30, 30] });
    }
  }, [site, points, selectedId, villages, selectedVillages, showPlanned, onSelect, onVillage, focus]);

  useEffect(() => {
    if (focus && map.current) map.current.setView([focus.position.lat, focus.position.lon], Math.max(map.current.getZoom(), 17));
  }, [focus?.id]);

  return <div ref={el} className="map" />;
}

export function Legend() {
  const items: [string, string, string][] = [
    ['#0B63B6', '#fff', 'Validé'],
    ['#fff', '#0B63B6', 'À valider'],
    ['#C0392B', '#fff', 'À corriger'],
  ];
  return (
    <div className="legend">
      {items.map(([f, r, l]) => (
        <span key={l}>
          <i style={{ background: f, borderColor: r === '#fff' ? f : r, boxShadow: r === '#fff' ? '0 0 0 1px #9ba6b2' : undefined }} />
          {l}
        </span>
      ))}
      <span>⊢ Affleurement (direction, pendage)</span>
    </div>
  );
}
