import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Check, ChevronRight, Mountain, Search, Shovel, X } from 'lucide-react-native';
import { color, font, radius, shadow, space } from '@/theme/tokens';
import { TopBar } from '@/components/chrome';
import { useLayout } from '@/theme/layout';
import { SampleTape, StatusTag } from '@/components/field';
import { T } from '@/components/ui';
import { useApp } from '@/store/app';
import { fmtCoord } from '@/domain/geo';
import { COLOURS, ROCK_TYPES, labelOf } from '@/domain/codes';
import type { GeoPoint } from '@/domain/types';

type Filter = 'toutes' | 'a_corriger' | 'a_synchroniser' | 'envoyee' | 'validee';

const FILTERS: { id: Filter; label: string; test: (p: GeoPoint) => boolean }[] = [
  { id: 'toutes', label: 'Toutes', test: () => true },
  { id: 'a_corriger', label: 'À corriger', test: (p) => p.validation === 'a_corriger' },
  { id: 'a_synchroniser', label: 'Sur la tablette', test: (p) => p.sync === 'a_synchroniser' },
  { id: 'envoyee', label: 'Envoyées', test: (p) => p.sync === 'envoyee' && p.validation === 'en_attente' },
  { id: 'validee', label: 'Validées', test: (p) => p.validation === 'validee' },
];

type Row = { type: 'day'; key: string; label: string; count: number } | { type: 'point'; key: string; point: GeoPoint };

export default function Fiches() {
  const points = useApp((s) => s.points);
  const user = useApp((s) => s.user);
  const [filter, setFilter] = useState<Filter>('toutes');
  const [kind, setKind] = useState<'tous' | 'prelevement' | 'affleurement'>('tous');
  const [mine, setMine] = useState(false);
  const [q, setQ] = useState('');
  const L = useLayout();

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.id, points.filter(f.test).length])) as Record<Filter, number>, [points]);

  const rows = useMemo<Row[]>(() => {
    const f = FILTERS.find((x) => x.id === filter)!;
    const needle = q.trim().toLowerCase();
    const list = points
      .filter(f.test)
      .filter((p) => kind === 'tous' || p.kind === kind)
      .filter((p) => !mine || p.geologist === user.name)
      .filter((p) => !needle || [p.reference, p.soil?.sampleNo, p.geologist, p.position.wptId].some((v) => v?.toLowerCase().includes(needle)))
      .sort((a, b) => b.collectedAt.localeCompare(a.collectedAt));
    const out: Row[] = [];
    let day = '';
    for (const p of list) {
      const d = p.collectedAt.slice(0, 10);
      if (d !== day) {
        day = d;
        out.push({ type: 'day', key: 'd' + d, label: dayLabel(d), count: list.filter((x) => x.collectedAt.startsWith(d)).length });
      }
      out.push({ type: 'point', key: p.id, point: p });
    }
    return out;
  }, [points, filter, kind, mine, q, user.name]);

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TopBar title="Fiches du site" subtitle={`${points.length} fiches, toutes équipes`} />
      <View style={{ backgroundColor: color.paper, paddingTop: L.compact ? space.m : space.l, paddingBottom: space.m, gap: space.m, borderBottomWidth: 1, borderBottomColor: color.rule }}>
        <View style={{ paddingHorizontal: L.gutter }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, backgroundColor: color.ground, borderRadius: radius.block, paddingHorizontal: space.m, height: 50 }}>
            <Search size={20} color={color.inkSoft} />
            <TextInput value={q} onChangeText={setQ} placeholder="Référence, échantillon, géologue" placeholderTextColor={color.inkMute} style={{ flex: 1, minWidth: 0, fontFamily: font.body, fontSize: 17, color: color.ink }} />
            {q ? (
              <Pressable onPress={() => setQ('')} hitSlop={12} accessibilityLabel="Effacer la recherche">
                <X size={20} color={color.inkSoft} />
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* status filters: the tab count tells what needs attention */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingHorizontal: L.gutter }}>
          {FILTERS.map((f) => {
            const on = f.id === filter;
            const alert = f.id === 'a_corriger' && counts[f.id] > 0;
            return (
              <Pressable key={f.id} onPress={() => setFilter(f.id)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 14, borderRadius: radius.input, backgroundColor: on ? color.lea : alert ? color.lateriteTint : color.paper, borderWidth: 1.5, borderColor: on ? color.lea : alert ? color.laterite : color.rule }}>
                <Text style={{ fontFamily: font.semibold, fontSize: 16, color: on ? color.paper : color.ink }}>{f.label}</Text>
                <Text style={{ fontFamily: font.bold, fontSize: 15, color: on ? color.paper : alert ? color.laterite : color.inkSoft }}>{counts[f.id]}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, rowGap: 0, paddingHorizontal: L.gutter }}>
          {(
            [
              ['tous', 'Tous les types'],
              ['prelevement', 'Sol'],
              ['affleurement', 'Affleurements'],
            ] as const
          ).map(([k, l]) => (
            <Radio key={k} label={l} on={kind === k} onPress={() => setKind(k)} />
          ))}
          {!L.compact ? <View style={{ flex: 1 }} /> : null}
          <Radio label="Mes fiches seulement" on={mine} onPress={() => setMine(!mine)} square />
        </View>
      </View>

      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={{ paddingHorizontal: L.gutter, paddingBottom: 120, width: '100%', maxWidth: 980, alignSelf: 'center' }}
        ListEmptyComponent={
          <View style={{ padding: space.huge, alignItems: 'center', gap: space.m }}>
            <T kind="heading">Aucune fiche ici</T>
            <T kind="soft" style={{ textAlign: 'center' }}>
              {filter === 'a_corriger' ? 'Le superviseur n’a rien demandé à corriger.' : 'Changez de filtre, ou créez un point depuis la carte.'}
            </T>
          </View>
        }
        renderItem={({ item }) =>
          item.type === 'day' ? (
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.m, paddingTop: space.xl, paddingBottom: space.s }}>
              <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.ink }}>{item.label}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 16, color: color.inkSoft }}>
                {item.count} fiche{item.count > 1 ? 's' : ''}
              </Text>
            </View>
          ) : (
            <PointRow p={item.point} compact={L.compact} />
          )
        }
      />
    </View>
  );
}

function PointRow({ p, compact }: { p: GeoPoint; compact: boolean }) {
  const fix = p.validation === 'a_corriger';
  const soil = p.kind === 'prelevement';
  const what = soil ? `Sol ${labelOf(COLOURS, p.soil?.colour ?? '').toLowerCase()}, ${p.soil?.depthCm ?? '?'} cm` : `${labelOf(ROCK_TYPES, p.outcrop?.rockType ?? '')}, ${p.outcrop?.strike ?? '?'}° / ${p.outcrop?.dip ?? '?'}°`;
  const meta = fix ? `« ${p.supervisorComment} »` : `${p.geologist}, ${new Date(p.collectedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}${compact ? '' : `, E ${fmtCoord(p.position.easting)} N ${fmtCoord(p.position.northing)}`}`;
  const swatch = soil ? COLOURS.items.find((c) => c.code === p.soil?.colour)?.swatch : undefined;
  return (
    <Pressable
      onPress={() => router.push(`/fiche/${p.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`Fiche ${p.reference}`}
      style={({ pressed }) => [{ backgroundColor: pressed ? color.leaTint : color.paper, padding: space.m, marginBottom: 8, borderRadius: radius.sheet, flexDirection: 'row', alignItems: 'center', gap: space.m, borderWidth: fix ? 1.5 : 0, borderColor: color.laterite }, shadow.card]}
    >
      <View style={{ width: 48, height: 48, borderRadius: radius.block, backgroundColor: color.leaTint, alignItems: 'center', justifyContent: 'center' }}>
        {soil ? <Shovel size={22} color={color.lea} /> : <Mountain size={22} color={color.lea} />}
        {swatch ? <View style={{ position: 'absolute', right: -3, bottom: -3, width: 16, height: 16, borderRadius: 8, backgroundColor: swatch, borderWidth: 2, borderColor: color.paper }} /> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, flexWrap: 'wrap' }}>
          <Text style={{ fontFamily: font.bold, fontSize: 16, color: color.ink }}>{p.reference}</Text>
          {soil && p.soil?.sampleNo ? <Text style={{ fontFamily: font.medium, fontSize: 13, color: color.inkMute }}>{p.soil.sampleNo}</Text> : null}
        </View>
        <Text style={{ fontFamily: font.medium, fontSize: 15, color: color.ink }} numberOfLines={1}>
          {what}
        </Text>
        <Text style={{ fontFamily: font.body, fontSize: 13, color: fix ? color.laterite : color.inkSoft }} numberOfLines={compact ? 2 : 1}>
          {meta}
        </Text>
        {compact ? <View style={{ marginTop: 4 }}><StatusTag point={p} compact /></View> : null}
      </View>
      {!compact ? <StatusTag point={p} compact /> : null}
      <ChevronRight size={20} color={color.inkMute} />
    </Pressable>
  );
}

function Radio({ label, on, onPress, square }: { label: string; on: boolean; onPress: () => void; square?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole={square ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
      <View style={{ width: 24, height: 24, borderRadius: square ? radius.input : 12, borderWidth: 2, borderColor: on ? color.lea : color.ruleStrong, alignItems: 'center', justifyContent: 'center', backgroundColor: square && on ? color.lea : color.paper }}>
        {on ? square ? <Check size={15} color={color.paper} strokeWidth={3} /> : <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color.lea }} /> : null}
      </View>
      <Text style={{ fontFamily: font.medium, fontSize: 16, color: color.ink }}>{label}</Text>
    </Pressable>
  );
}

function dayLabel(iso: string) {
  const today = new Date().toISOString().slice(0, 10);
  const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  if (iso === today) return 'Aujourd’hui';
  if (iso === y) return 'Hier';
  const s = new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
