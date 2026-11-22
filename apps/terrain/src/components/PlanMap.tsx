import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { LocateFixed, Minus, Plus } from 'lucide-react-native';
import { color, font, radius, space } from '@/theme/tokens';
import type { GeoPoint, Site } from '@/domain/types';
import { BOUNDS } from '@/data/seed';

/**
 * Field plan of the permit, drawn locally in SVG from UTM coordinates:
 * works with no network and no tile download. Outcrops use the geological
 * strike-and-dip symbol; soil samples are dots coloured by status.
 */
interface Props {
  site: Site;
  points: GeoPoint[];
  planned: [number, number][];
  me: { easting: number; northing: number; accuracy: number } | null;
  nextNode?: [number, number] | null;
  duplicateRadius: number;
  selectedId?: string | null;
  onSelect?: (p: GeoPoint | null) => void;
  showPlanned?: boolean;
  showOutcrops?: boolean;
}

/** Sample symbol by status: sober, readable in sun, and never colour alone (fill vs ring). */
export function sampleStyle(p: GeoPoint): { fill: string; stroke: string } {
  if (p.validation === 'a_corriger') return { fill: MAP.fix, stroke: MAP.fix };
  if (p.validation === 'validee') return { fill: MAP.valid, stroke: MAP.valid };
  if (p.sync === 'envoyee') return { fill: '#FFFFFF', stroke: MAP.valid };
  return { fill: MAP.local, stroke: MAP.local };
}

const MAP = {
  bg: '#FFFFFF',
  grid: '#E3E8ED',
  gridLabel: '#7A8590',
  frame: '#F4F6F8',
  permit: '#075697',
  valid: '#075697',
  local: '#7D8792',
  fix: '#B23A1E',
  outcrop: '#2B3036',
  planned: '#B4BDC6',
  stripped: '#3E7D57',
  lowland: '#8A6A4A',
  me: '#1F7AE0',
};

const centroid = (r: [number, number][]) => {
  const pts = r.slice(0, -1);
  return [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length] as [number, number];
};

export function PlanMap({ site, points, planned, me, nextNode, duplicateRadius, selectedId, onSelect, showPlanned = true, showOutcrops = true }: Props) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState({ cx: (BOUNDS.minE + BOUNDS.maxE) / 2, cy: (BOUNDS.minN + BOUNDS.maxN) / 2, k: 0 });
  const g = useRef({ startView: view, startDist: 0, moved: 0, start: { x: 0, y: 0 } });

  // the map is fitted inside the coordinate frame (left 52 px, bottom 22 px) and clear of the zoom buttons (right 64 px)
  const RM = size.w < 600 ? 8 : 64; // on a phone the buttons may cover the map edge, the permit gets the width
  const OX = (52 - RM) / 2;
  const OY = (56 - 22) / 2;
  const fitK = size.w ? Math.min((size.w - 52 - RM) / (BOUNDS.maxE - BOUNDS.minE), (size.h - 22 - 56) / (BOUNDS.maxN - BOUNDS.minN)) : 1;
  const k = view.k || fitK;
  const X = (e: number) => (e - view.cx) * k + size.w / 2 + OX;
  const Y = (n: number) => size.h / 2 - (n - view.cy) * k + OY;

  const viewRef = useRef(view);
  viewRef.current = { ...view, k };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          g.current.startView = viewRef.current;
          g.current.moved = 0;
          g.current.start = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY };
          g.current.startDist = 0;
        },
        onPanResponderMove: (e, gs) => {
          const t = e.nativeEvent.touches;
          const sv = g.current.startView;
          g.current.moved = Math.max(g.current.moved, Math.hypot(gs.dx, gs.dy));
          if (t.length >= 2) {
            const d = Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
            if (!g.current.startDist) g.current.startDist = d;
            const nk = Math.min(fitK * 14, Math.max(fitK * 0.8, sv.k * (d / g.current.startDist)));
            setView({ cx: sv.cx, cy: sv.cy, k: nk });
          } else if (!g.current.startDist) {
            setView({ cx: sv.cx - gs.dx / sv.k, cy: sv.cy + gs.dy / sv.k, k: sv.k });
          }
        },
        onPanResponderRelease: () => {
          if (g.current.moved < 8 && onSelect) {
            const { x, y } = g.current.start;
            const v = viewRef.current;
            let best: GeoPoint | null = null;
            let bd = 30;
            for (const p of points) {
              const px = (p.position.easting - v.cx) * v.k + size.w / 2 + OX;
              const py = size.h / 2 - (p.position.northing - v.cy) * v.k + OY;
              const d = Math.hypot(px - x, py - y);
              if (d < bd) {
                bd = d;
                best = p;
              }
            }
            onSelect(best);
          }
        },
      }),
    [points, size, fitK, onSelect],
  );

  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const ring = (r: [number, number][]) => r.map(([e, n]) => `${X(e)},${Y(n)}`).join(' ');

  // UTM grid every 100 m (50 m when zoomed), labelled in the frame
  const step = k > fitK * 3 ? 50 : 100;
  const gridLines: React.ReactNode[] = [];
  const frameLabels: { key: string; axis: 'e' | 'n'; pos: number; v: number }[] = [];
  const every = k > fitK * 1.5 ? step : step * 2;
  if (size.w) {
    const e0 = Math.ceil((view.cx - size.w / 2 / k) / step) * step;
    for (let e = e0; X(e) < size.w; e += step) {
      gridLines.push(<Line key={'e' + e} x1={X(e)} y1={0} x2={X(e)} y2={size.h} stroke={MAP.grid} strokeWidth={1} />);
      if (e % every === 0 && X(e) > 80 && X(e) < size.w - 60) frameLabels.push({ key: 'te' + e, axis: 'e', pos: X(e), v: e });
    }
    const n0 = Math.ceil((view.cy - size.h / 2 / k) / step) * step;
    for (let n = n0; Y(n) > 0; n += step) {
      gridLines.push(<Line key={'n' + n} x1={0} y1={Y(n)} x2={size.w} y2={Y(n)} stroke={MAP.grid} strokeWidth={1} />);
      if (n % every === 0 && Y(n) > 70 && Y(n) < size.h - 50) frameLabels.push({ key: 'tn' + n, axis: 'n', pos: Y(n), v: n });
    }
  }

  const zoom = (f: number) => setView((v) => ({ ...v, k: Math.min(fitK * 14, Math.max(fitK * 0.8, (v.k || fitK) * f)) }));
  const recentre = () => (me ? setView({ cx: me.easting, cy: me.northing, k: Math.max(k, fitK * 3) }) : setView({ cx: (BOUNDS.minE + BOUNDS.maxE) / 2, cy: (BOUNDS.minN + BOUNDS.maxN) / 2, k: 0 }));

  // scale bar: pick a round length ≈ 120 px
  const target = 120 / k;
  const bar = [10, 20, 50, 100, 200, 500].find((m) => m >= target * 0.6) ?? 500;

  const ptR = Math.max(3.5, Math.min(7, k * 4));
  const F = 22; // coordinate frame width
  const fmt = (v: number) => `${Math.floor(v / 1000)} ${String(v % 1000).padStart(3, '0')}`;
  const sc = centroid(site.stripped);
  const lc = centroid(site.lowland);

  return (
    <View style={{ flex: 1, backgroundColor: MAP.bg, overflow: 'hidden' }} onLayout={onLayout}>
      {size.w > 0 && (
        <View style={{ flex: 1 }} {...responder.panHandlers}>
          <Svg width={size.w} height={size.h}>
            {gridLines}
            <Polygon points={ring(site.outline)} fill="rgba(7,86,151,0.035)" stroke={MAP.permit} strokeWidth={2} />
            <Polygon points={ring(site.stripped)} fill="rgba(62,125,87,0.16)" stroke={MAP.stripped} strokeWidth={1.2} />
            <Polygon points={ring(site.lowland)} fill="rgba(138,106,74,0.10)" stroke={MAP.lowland} strokeWidth={1.2} strokeDasharray="5 4" />
            {k > fitK * 0.9 ? (
              <G>
                <SvgText x={X(sc[0])} y={Y(sc[1])} fontSize={11} fontFamily={font.semibold} fill={MAP.stripped} textAnchor="middle">Zone décapée</SvgText>
                <SvgText x={X(lc[0])} y={Y(lc[1])} fontSize={11} fontFamily={font.semibold} fill={MAP.lowland} textAnchor="middle">Bas-fond</SvgText>
                <SvgText x={X(site.outline[3][0]) + 8} y={Y(site.outline[3][1]) + 16} fontSize={12} fontFamily={font.bold} fill={MAP.permit}>{`Permis ${site.name}`}</SvgText>
              </G>
            ) : null}

            {showPlanned && planned.map(([e, n], i) => <Circle key={'pl' + i} cx={X(e)} cy={Y(n)} r={1.8} fill={MAP.planned} />)}

            {me && nextNode ? (
              <G>
                <Line x1={X(me.easting)} y1={Y(me.northing)} x2={X(nextNode[0])} y2={Y(nextNode[1])} stroke={MAP.me} strokeWidth={1.5} strokeDasharray="4 4" />
                <Circle cx={X(nextNode[0])} cy={Y(nextNode[1])} r={7} fill="none" stroke={MAP.me} strokeWidth={1.8} />
              </G>
            ) : null}

            {points.map((p) => {
              const x = X(p.position.easting);
              const y = Y(p.position.northing);
              const sel = p.id === selectedId;
              if (p.kind === 'affleurement') {
                if (!showOutcrops) return null;
                // geological strike-and-dip symbol
                const s = (p.outcrop?.strike ?? 0) * (Math.PI / 180);
                const L = 9;
                const dx = Math.sin(s) * L;
                const dy = -Math.cos(s) * L;
                const tx = Math.cos(s) * 5;
                const ty = Math.sin(s) * 5;
                return (
                  <G key={p.id}>
                    {sel && <Circle cx={x} cy={y} r={14} fill="rgba(7,86,151,0.10)" stroke={MAP.permit} strokeWidth={1.5} />}
                    <Line x1={x - dx} y1={y - dy} x2={x + dx} y2={y + dy} stroke={MAP.outcrop} strokeWidth={1.8} />
                    <Line x1={x} y1={y} x2={x + tx} y2={y + ty} stroke={MAP.outcrop} strokeWidth={1.8} />
                    {k > fitK * 1.8 && <SvgText x={x + tx + 3} y={y + ty + 4} fontSize={10} fontFamily={font.semibold} fill={MAP.outcrop}>{p.outcrop?.dip ?? ''}</SvgText>}
                  </G>
                );
              }
              const st = sampleStyle(p);
              return (
                <G key={p.id}>
                  {sel && <Circle cx={x} cy={y} r={ptR + 6} fill="none" stroke={MAP.permit} strokeWidth={2} />}
                  <Circle cx={x} cy={y} r={ptR} fill={st.fill} stroke={st.stroke} strokeWidth={1.4} />
                  {k > fitK * 3 && <SvgText x={x + ptR + 3} y={y + 4} fontSize={10} fontFamily={font.medium} fill={MAP.gridLabel}>{p.reference.split('-').pop()}</SvgText>}
                </G>
              );
            })}

            {me ? (
              <G>
                <Circle cx={X(me.easting)} cy={Y(me.northing)} r={Math.max(me.accuracy * k, 9)} fill="rgba(31,122,224,0.14)" stroke="rgba(31,122,224,0.35)" strokeWidth={1} />
                <Circle cx={X(me.easting)} cy={Y(me.northing)} r={6.5} fill={MAP.me} stroke="#FFFFFF" strokeWidth={2.5} />
              </G>
            ) : null}

            {/* coordinate frame, like a printed field map */}
            <Rect x={0} y={size.h - F} width={size.w} height={F} fill={MAP.frame} />
            <Rect x={0} y={0} width={F + 30} height={size.h - F} fill={MAP.frame} opacity={0.9} />
            {frameLabels.map((l) => (l.axis === 'e' ? (
              <SvgText key={l.key} x={l.pos} y={size.h - 7} fontSize={10} fontFamily={font.medium} fill={MAP.gridLabel} textAnchor="middle">{fmt(l.v)}</SvgText>
            ) : (
              <SvgText key={l.key} x={4} y={l.pos + 3} fontSize={10} fontFamily={font.medium} fill={MAP.gridLabel}>{fmt(l.v)}</SvgText>
            )))}
            <SvgText x={size.w - 8} y={size.h - 7} fontSize={10} fontFamily={font.semibold} fill={MAP.gridLabel} textAnchor="end">UTM 30N</SvgText>

            {/* north arrow and scale */}
            <G>
              <Path d={`M${size.w - 28} 14 L${size.w - 35} 32 L${size.w - 28} 28 L${size.w - 21} 32 Z`} fill={color.ink} />
              <SvgText x={size.w - 28} y={46} fontSize={11} fontFamily={font.bold} fill={color.ink} textAnchor="middle">N</SvgText>
            </G>
            <G>
              <Rect x={F + 42} y={size.h - F - 16} width={bar * k} height={4} fill={color.ink} />
              <Rect x={F + 42 + (bar * k) / 2} y={size.h - F - 16} width={(bar * k) / 2} height={4} fill="#FFFFFF" stroke={color.ink} strokeWidth={1} />
              <SvgText x={F + 42 + bar * k + 6} y={size.h - F - 11} fontSize={11} fontFamily={font.semibold} fill={color.ink}>{`${bar} m`}</SvgText>
            </G>
          </Svg>
        </View>
      )}
      <View style={{ position: 'absolute', right: 10, top: 58, backgroundColor: color.paper, borderRadius: radius.block, borderWidth: 1, borderColor: color.rule, overflow: 'hidden' }}>
        <MapBtn onPress={() => zoom(1.5)} label="Zoomer">
          <Plus size={20} color={color.ink} />
        </MapBtn>
        <View style={{ height: 1, backgroundColor: color.rule }} />
        <MapBtn onPress={() => zoom(1 / 1.5)} label="Dézoomer">
          <Minus size={20} color={color.ink} />
        </MapBtn>
        <View style={{ height: 1, backgroundColor: color.rule }} />
        <MapBtn onPress={recentre} label="Centrer sur ma position">
          <LocateFixed size={20} color={color.lea} />
        </MapBtn>
      </View>
    </View>
  );
}

function MapBtn({ children, onPress, label }: { children: React.ReactNode; onPress: () => void; label: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ width: 48, height: 48, backgroundColor: pressed ? color.ground : color.paper, alignItems: 'center', justifyContent: 'center' })}>
      {children}
    </Pressable>
  );
}

/** Legend that matches the map symbols exactly. Always visible under the map. */
export function MapLegend({ compact }: { compact?: boolean }) {
  const dot = (fill: string, stroke: string) => (
    <Svg width={14} height={14}>
      <Circle cx={7} cy={7} r={5} fill={fill} stroke={stroke} strokeWidth={1.6} />
    </Svg>
  );
  const items: [React.ReactNode, string][] = [
    [dot(MAP.valid, MAP.valid), 'Validé'],
    [dot('#FFFFFF', MAP.valid), 'Au siège'],
    [dot(MAP.local, MAP.local), 'Sur la tablette'],
    [dot(MAP.fix, MAP.fix), 'À corriger'],
    [
      <Svg width={16} height={14}>
        <Line x1={2} y1={12} x2={14} y2={2} stroke={MAP.outcrop} strokeWidth={1.8} />
        <Line x1={8} y1={7} x2={11} y2={11} stroke={MAP.outcrop} strokeWidth={1.8} />
      </Svg>,
      'Affleurement (direction, pendage)',
    ],
    [
      <Svg width={14} height={14}>
        <Circle cx={7} cy={7} r={2} fill={MAP.planned} />
      </Svg>,
      'Point prévu de la grille',
    ],
    [
      <Svg width={14} height={14}>
        <Circle cx={7} cy={7} r={5} fill={MAP.me} stroke="#FFFFFF" strokeWidth={2} />
      </Svg>,
      'Ma position',
    ],
  ];
  return (
    <View style={{ flexDirection: 'row', flexWrap: compact ? 'nowrap' : 'wrap', columnGap: space.l, rowGap: 6 }}>
      {items.map(([sym, l]) => (
        <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {sym}
          <Text style={{ fontFamily: font.medium, fontSize: 13, color: color.inkSoft }}>{l}</Text>
        </View>
      ))}
    </View>
  );
}
