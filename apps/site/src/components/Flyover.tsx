import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import maplibregl, { type Map as MLMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { centre, geo, permit, stripped, lowland } from '~/data';

export interface Camera { center: [number, number]; zoom: number; pitch: number; bearing: number }
export interface FlyoverHandle { fly: (c: Camera, duration?: number) => void; mark: (at: [number, number] | null) => void }
export type PickKind = 'sample' | 'grid' | 'stripped' | 'lowland';
export interface Pick { kind: PickKind; at: [number, number]; props: Record<string, any> }

const centroid = (r: [number, number][]) => [r.slice(0, -1).reduce((a, p) => a + p[0], 0) / (r.length - 1), r.slice(0, -1).reduce((a, p) => a + p[1], 0) / (r.length - 1)] as [number, number];

/**
 * Photorealistic 3D view of the permit: Esri satellite imagery draped on the real
 * relief (AWS Terrain Tiles), with the permit, zones and sampling grid on top.
 */
export const Flyover = forwardRef<FlyoverHandle, { initial: Camera; spin?: boolean; interactive?: boolean; showGrid?: boolean; labels?: boolean; onPick?: (p: Pick | null) => void; padding?: () => { left?: number; top?: number; bottom?: number; right?: number } }>(function Flyover({ initial, spin, interactive = true, showGrid = true, labels = true, onPick, padding }, ref) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  useImperativeHandle(ref, () => ({
    fly: (c, duration = 3500) => map.current?.flyTo({ ...c, duration, essential: true, curve: 1.2 }),
    mark: (at) => (map.current?.getSource('picked') as any)?.setData({ type: 'FeatureCollection', features: at ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: at } }] : [] }),
  }));

  useEffect(() => {
    if (!el.current) return;
    const m = new maplibregl.Map({
      container: el.current,
      interactive,
      attributionControl: { compact: true },
      maxPitch: 80,
      ...initial,
      style: {
        version: 8,
        sources: {
          sat: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 18, attribution: 'Imagerie Esri, Maxar' },
          dem: { type: 'raster-dem', tiles: ['https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'], tileSize: 256, encoding: 'terrarium', maxzoom: 14, attribution: 'Relief : AWS Terrain Tiles' },
          permit: { type: 'geojson', data: geo.permit as any },
          stripped: { type: 'geojson', data: geo.stripped as any },
          lowland: { type: 'geojson', data: geo.lowland as any },
          grid: { type: 'geojson', data: geo.grid as any },
          samples: { type: 'geojson', data: geo.samples as any },
          picked: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
        },
        layers: [
          { id: 'bg', type: 'background', paint: { 'background-color': '#26362a' } },
          { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': 0.05, 'raster-contrast': 0.08 } },
          { id: 'stripped-f', type: 'fill', source: 'stripped', paint: { 'fill-color': '#2E9E5B', 'fill-opacity': 0.35 } },
          { id: 'stripped-l', type: 'line', source: 'stripped', paint: { 'line-color': '#8BE3A8', 'line-width': 2 } },
          { id: 'lowland-f', type: 'fill', source: 'lowland', paint: { 'fill-color': '#B9853E', 'fill-opacity': 0.25 } },
          { id: 'lowland-l', type: 'line', source: 'lowland', paint: { 'line-color': '#F3C47A', 'line-width': 2, 'line-dasharray': [3, 2] } },
          { id: 'permit-halo', type: 'line', source: 'permit', paint: { 'line-color': '#ffffff', 'line-width': 5, 'line-opacity': 0.85 } },
          { id: 'permit', type: 'line', source: 'permit', paint: { 'line-color': '#0B63B6', 'line-width': 2.5 } },
          ...(showGrid
            ? ([
                { id: 'grid', type: 'circle', source: 'grid', paint: { 'circle-radius': 2.5, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.2, 'circle-stroke-opacity': 0.8 } },
                { id: 'samples', type: 'circle', source: 'samples', paint: { 'circle-radius': 5.5, 'circle-color': '#0B63B6', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.8 } },
                { id: 'picked-ring', type: 'circle', source: 'picked', paint: { 'circle-radius': 13, 'circle-color': 'rgba(255,200,0,.18)', 'circle-stroke-color': '#FFC800', 'circle-stroke-width': 3 } },
              ] as any[])
            : []),
        ],
        sky: { 'sky-color': '#8fb4d9', 'horizon-color': '#d6e4ef', 'fog-color': '#d6e4ef', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.4 },
      },
    });
    map.current = m;
    if (padding) m.setPadding({ left: 0, top: 0, right: 0, bottom: 0, ...padding() });
    m.on('load', () => {
      m.setTerrain({ source: 'dem', exaggeration: 2.2 });
      if (interactive) {
        // un clic choisit le point le plus proche, sinon la zone touchée
        const hit = ['samples', 'grid', 'stripped-f', 'lowland-f'];
        const kinds: Record<string, PickKind> = { samples: 'sample', grid: 'grid', 'stripped-f': 'stripped', 'lowland-f': 'lowland' };
        m.on('click', (e) => {
          const r = 9, box: [[number, number], [number, number]] = [[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]];
          const f = m.queryRenderedFeatures(box, { layers: hit.filter((id) => m.getLayer(id)) });
          const best = hit.map((id) => f.find((x) => x.layer.id === id)).find(Boolean);
          if (!best) return pickRef.current?.(null);
          const g: any = best.geometry;
          const at: [number, number] = g.type === 'Point' ? [g.coordinates[0], g.coordinates[1]] : [e.lngLat.lng, e.lngLat.lat];
          pickRef.current?.({ kind: kinds[best.layer.id], at, props: best.properties ?? {} });
        });
        m.on('mousemove', (e) => {
          const r = 9, box: [[number, number], [number, number]] = [[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]];
          m.getCanvas().style.cursor = m.queryRenderedFeatures(box, { layers: hit.filter((id) => m.getLayer(id)) }).length ? 'pointer' : '';
        });
      }
      if (labels) {
        const label = (text: string, at: [number, number], big = false) => {
          const d = document.createElement('div');
          d.className = 'fly-label' + (big ? ' big' : '');
          d.textContent = text;
          new maplibregl.Marker({ element: d }).setLngLat(at).addTo(m);
        };
        label('Permis Anta Mining', [permit[3][0] + 0.0005, permit[3][1] - 0.0004], true);
        label('Zone décapée', centroid(stripped));
        label('Bas-fond', centroid(lowland));
      }
    });
    let raf = 0;
    if (spin) {
      const step = () => {
        if (!m.isMoving()) m.setBearing((m.getBearing() + 0.04) % 360);
        raf = requestAnimationFrame(step);
      };
      m.once('idle', () => (raf = requestAnimationFrame(step)));
    }
    return () => {
      cancelAnimationFrame(raf);
      m.remove();
    };
  }, []);

  return <div ref={el} style={{ position: 'absolute', inset: 0, background: 'linear-gradient(#a9c8e6 0%, #d6e4ef 42%, #26362a 43%)' }} />;
});

export const CAMERAS = {
  overview: { center: centre, zoom: 14.6, pitch: 62, bearing: -28 },
  hero: { center: centre, zoom: 15.1, pitch: 64, bearing: 20 },
};
