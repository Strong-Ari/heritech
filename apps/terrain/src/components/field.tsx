import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { Check, CircleAlert, Clock, CloudUpload, Lock, PencilLine } from 'lucide-react-native';
import { color, font, radius, space } from '@/theme/tokens';
import type { GeoPoint } from '@/domain/types';
import { SLOPE_DIRECTIONS, SLOPE_FLAT } from '@/domain/codes';
import { T } from './ui';

/* ---------- Status of a record: icon + words, never colour alone ---------- */

export function statusOf(p: GeoPoint): { label: string; fg: string; bg: string; Icon: any } {
  if (p.validation === 'validee') return { label: 'Validée', fg: color.forest, bg: color.forestTint, Icon: Lock };
  if (p.validation === 'a_corriger') return { label: 'À corriger', fg: color.laterite, bg: color.lateriteTint, Icon: PencilLine };
  if (p.sync === 'conflit') return { label: 'En conflit', fg: color.laterite, bg: color.lateriteTint, Icon: CircleAlert };
  if (p.sync === 'envoyee') return { label: 'Envoyée au siège', fg: color.lea, bg: color.leaTint, Icon: Check };
  if (p.sync === 'brouillon') return { label: 'Brouillon', fg: color.inkSoft, bg: color.ground, Icon: PencilLine };
  return { label: 'Sur la tablette', fg: color.pending, bg: color.ground, Icon: CloudUpload };
}

export function StatusTag({ point, compact }: { point: GeoPoint; compact?: boolean }) {
  const s = statusOf(point);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: s.bg, borderRadius: radius.round, paddingHorizontal: 10, paddingVertical: compact ? 3 : 5, alignSelf: 'flex-start' }}>
      <s.Icon size={compact ? 14 : 16} color={s.fg} strokeWidth={2.4} />
      <Text style={{ fontFamily: font.semibold, fontSize: compact ? 14 : 15, color: s.fg }}>{s.label}</Text>
    </View>
  );
}

/* ---------- Reference of a record: what the geologist writes on the sample bag ---------- */

export function SampleTape({ reference, sub, size = 'm' }: { reference: string; sub?: string; size?: 'm' | 'l' }) {
  const big = size === 'l';
  return (
    <View style={{ alignSelf: 'flex-start', borderLeftWidth: 3, borderLeftColor: color.lea, paddingLeft: big ? 12 : 8 }}>
      <Text style={{ fontFamily: font.bold, fontSize: big ? 24 : 16, color: color.ink, letterSpacing: 0.4, fontVariant: ['tabular-nums'] }}>{reference}</Text>
      {sub ? <Text style={{ fontFamily: font.medium, fontSize: big ? 15 : 13, color: color.inkSoft }}>{sub}</Text> : null}
    </View>
  );
}

/* ---------- Precision rings: GPS averaging made visible ---------- */

export function PrecisionRings({ accuracy, target, samples, running, size = 300 }: { accuracy: number | null; target: number; samples: number; running: boolean; size?: number }) {
  const ok = accuracy != null && accuracy <= target;
  const c = size / 2;
  // ring radius maps 0..30 m onto the dial
  const r = (m: number) => Math.max(10, Math.min(c - 14, (m / 30) * (c - 14)));
  const acc = accuracy ?? 30;
  return (
    <View style={{ alignItems: 'center' }}>
      <Svg width={size} height={size}>
        {[30, 20, 10, 5].map((m) => (
          <G key={m}>
            <Circle cx={c} cy={c} r={r(m)} stroke={color.rule} strokeWidth={1.5} fill="none" strokeDasharray={m === target ? undefined : '4 6'} />
            <SvgText x={c + r(m) * 0.72 + 4} y={c - r(m) * 0.72 - 2} fontSize={13} fill={color.inkMute} fontFamily={font.semibold}>{`${m} m`}</SvgText>
          </G>
        ))}
        <Circle cx={c} cy={c} r={r(target)} stroke={color.forest} strokeWidth={2.5} fill="none" />
        <Circle cx={c} cy={c} r={r(acc)} fill={ok ? 'rgba(31,107,69,0.18)' : 'rgba(7,86,151,0.10)'} stroke={ok ? color.forest : color.lea} strokeWidth={2} />
        <Line x1={c - 12} y1={c} x2={c + 12} y2={c} stroke={color.ink} strokeWidth={2.5} />
        <Line x1={c} y1={c - 12} x2={c} y2={c + 12} stroke={color.ink} strokeWidth={2.5} />
      </Svg>
      <View style={{ alignItems: 'center', marginTop: -space.s }}>
        <Text style={{ fontFamily: font.bold, fontSize: Math.round(size * 0.12), color: color.ink, fontVariant: ['tabular-nums'] }}>{accuracy == null ? '— m' : `± ${accuracy.toFixed(1).replace('.', ',')} m`}</Text>
        <T kind="soft">
          {running ? `${samples} mesures moyennées` : ok ? 'Précision atteinte' : `Objectif : ${target} m ou mieux`}
        </T>
      </View>
    </View>
  );
}

/* ---------- Slope rose: pick the down-slope direction ---------- */

export function SlopeRose({ value, onChange, heading, size = 280 }: { value: string; onChange: (v: string) => void; heading?: number | null; size?: number }) {
  const c = size / 2;
  const R = Math.round(size * 0.386);
  const k = Math.round(size * 0.19);
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
          <Circle cx={c} cy={c} r={R + 26} fill={color.paper} stroke={color.rule} strokeWidth={1.5} />
          <Circle cx={c} cy={c} r={size * 0.13} fill={value === SLOPE_FLAT ? color.lea : color.ground} />
          {heading != null ? (
            <G rotation={heading} origin={`${c}, ${c}`}>
              <Path d={`M${c} ${c - R + 4} L${c - 8} ${c - R + 22} L${c + 8} ${c - R + 22} Z`} fill={color.inkSoft} />
            </G>
          ) : null}
          {value && value !== SLOPE_FLAT ? (
            <G rotation={SLOPE_DIRECTIONS.indexOf(value as any) * 45} origin={`${c}, ${c}`}>
              <Line x1={c} y1={c - size * 0.14} x2={c} y2={c - R + k / 2 + 6} stroke={color.lea} strokeWidth={5} strokeLinecap="round" />
              <Path d={`M${c} ${c - R + k / 2 - 6} L${c - 12} ${c - R + k / 2 + 16} L${c + 12} ${c - R + k / 2 + 16} Z`} fill={color.lea} />
            </G>
          ) : null}
        </Svg>
        {SLOPE_DIRECTIONS.map((d, i) => {
          const a = (i * 45 * Math.PI) / 180;
          const x = c + Math.sin(a) * R;
          const y = c - Math.cos(a) * R;
          const on = value === d;
          return (
            <Pressable
              key={d}
              accessibilityRole="radio"
              accessibilityLabel={`Pente vers ${d}`}
              accessibilityState={{ selected: on }}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onChange(on ? '' : d);
              }}
              style={{ position: 'absolute', left: x - k / 2, top: y - k / 2, width: k, height: k, borderRadius: k / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? color.lea : 'transparent' }}
            >
              <Text style={{ fontFamily: font.bold, fontSize: 16, color: on ? color.paper : color.ink }}>{d}</Text>
            </Pressable>
          );
        })}
        <Pressable accessibilityRole="radio" accessibilityLabel="Terrain plat" onPress={() => onChange(value === SLOPE_FLAT ? '' : SLOPE_FLAT)} style={{ position: 'absolute', left: c - size * 0.13, top: c - size * 0.13, width: size * 0.26, height: size * 0.26, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: font.semibold, fontSize: 14, color: value === SLOPE_FLAT ? color.paper : color.ink }}>Plat</Text>
        </Pressable>
      </View>
      {heading != null ? (
        <T kind="soft" style={{ marginTop: space.xs }}>
          Le repère gris montre où pointe la tablette ({Math.round(heading)}°)
        </T>
      ) : null}
    </View>
  );
}

export function Pill({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'neutral' | 'warn' | 'ok' | 'info' }) {
  const map = {
    neutral: [color.ground, color.inkSoft],
    warn: [color.lateriteTint, color.laterite],
    ok: [color.forestTint, color.forest],
    info: [color.leaTint, color.lea],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.round, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' }}>
      <Text style={{ fontFamily: font.semibold, fontSize: 14, color: fg }}>{children}</Text>
    </View>
  );
}

export { Clock };
