import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight, Info, Layers, LocateFixed, Minus, Mountain, Navigation, Plus, Shovel, X } from 'lucide-react-native';
import { color, font, radius, shadow, space } from '@/theme/tokens';
import { TopBar } from '@/components/chrome';
import { useLayout } from '@/theme/layout';
import { PlanMap } from '@/components/PlanMap';
import { SiteMap, type SiteMapHandle } from '@/components/sitemap/SiteMap';
import { buildMapData } from '@/components/sitemap/data';
import type { MapEvent } from '@/components/sitemap/html';
import { StatusTag } from '@/components/field';
import { useActiveMission, useApp } from '@/store/app';
import { useLivePosition, useOnline } from '@/services/device';
import { nearestPlanned } from '@/domain/rules';
import { bearingLabel, fmtCoord } from '@/domain/geo';
import { labelOf, COLOURS, ROCK_TYPES } from '@/domain/codes';

const DIR_FR: Record<string, string> = { N: 'au nord', NE: 'au nord-est', E: 'à l’est', SE: 'au sud-est', S: 'au sud', SO: 'au sud-ouest', O: 'à l’ouest', NO: 'au nord-ouest' };

export default function Carte() {
  const site = useApp((s) => s.site);
  const points = useApp((s) => s.points);
  const settings = useApp((s) => s.settings);
  const mission = useActiveMission();
  const me = useLivePosition();
  const online = useOnline();
  const L = useLayout();
  const map = useRef<SiteMapHandle>(null);
  const [selId, setSelId] = useState<string | null>(null);
  const [base, setBase] = useState<'satellite' | 'plan'>('satellite');
  const [show, setShow] = useState({ planned: true, outcrops: true });
  const [panel, setPanel] = useState<null | 'layers' | 'legend'>(null);

  const sitePoints = useMemo(() => points.filter((p) => p.siteId === site.id), [points, site.id]);
  const soil = sitePoints.filter((p) => p.kind === 'prelevement');
  const next = me && mission.planned.length ? nearestPlanned(mission.planned, soil, me.easting, me.northing, settings.duplicateRadius) : null;
  const done = mission.planned.filter((n) => soil.some((p) => Math.hypot(n[0] - p.position.easting, n[1] - p.position.northing) < settings.duplicateRadius)).length;
  const pct = mission.planned.length ? done / mission.planned.length : 0;
  const nextDir = next && me ? bearingLabel((Math.atan2(next.node[0] - me.easting, next.node[1] - me.northing) * 180) / Math.PI) : null;
  const sel = selId ? sitePoints.find((p) => p.id === selId) ?? null : null;

  // round the live position so the map is not redrawn for every centimetre
  const meKey = me ? `${Math.round(me.easting)}:${Math.round(me.northing)}:${Math.round(me.accuracy)}` : '';
  const data = useMemo(
    () => buildMapData({ site, points: sitePoints, planned: mission.planned, me, next: next?.node ?? null, selectedId: selId, showPlanned: show.planned, showOutcrops: show.outcrops, base }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [site, sitePoints, mission.planned, meKey, next?.node?.[0], next?.node?.[1], selId, show, base],
  );
  const onEvent = useCallback((e: MapEvent) => {
    if (e.type === 'select') {
      setSelId(e.id);
      setPanel(null);
    }
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: color.night }}>
      <TopBar title={site.name} subtitle={site.permitNo} />

      <View style={{ flex: 1 }}>
        {online ? (
          <SiteMap ref={map} data={data} onEvent={onEvent} />
        ) : (
          <PlanMap site={site} points={sitePoints} planned={mission.planned} me={me} nextNode={next?.node ?? null} duplicateRadius={settings.duplicateRadius} selectedId={selId} onSelect={(p) => setSelId(p?.id ?? null)} showPlanned={show.planned} showOutcrops={show.outcrops} />
        )}

        {/* Mission card: tells what the team is doing here, opens the missions */}
        <View style={{ position: 'absolute', top: space.m, left: space.m, right: L.compact ? 64 : undefined, width: L.compact ? undefined : 420 }} pointerEvents="box-none">
          <Pressable onPress={() => router.push('/missions')} accessibilityRole="button" accessibilityLabel="Voir les missions" style={({ pressed }) => [{ backgroundColor: pressed ? color.ground : color.paper, borderRadius: radius.sheet, paddingVertical: 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }, shadow.float]}>
            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: color.leaTint, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: font.bold, fontSize: 12, color: color.lea }}>{Math.round(pct * 100)}%</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.ink }} numberOfLines={1}>
                {mission.name}
              </Text>
              <View style={{ height: 4, borderRadius: 2, backgroundColor: color.rule, overflow: 'hidden' }}>
                <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: color.lea }} />
              </View>
              <Text style={{ fontFamily: font.body, fontSize: 12, color: color.inkSoft }}>
                {done} sur {mission.planned.length} points de la grille
              </Text>
            </View>
            <ChevronRight size={20} color={color.inkMute} />
          </Pressable>
          {!online ? (
            <View style={[{ marginTop: 8, alignSelf: 'flex-start', backgroundColor: color.night, borderRadius: radius.round, paddingHorizontal: 12, paddingVertical: 6 }, shadow.card]}>
              <Text style={{ fontFamily: font.semibold, fontSize: 13, color: color.paper }}>Hors ligne : plan du permis sans image satellite</Text>
            </View>
          ) : null}
        </View>

        {/* Map tools */}
        <View style={{ position: 'absolute', top: space.m, right: space.m, gap: space.s }} pointerEvents="box-none">
          <Fab label="Fonds de carte et couches" onPress={() => setPanel(panel === 'layers' ? null : 'layers')} active={panel === 'layers'}>
            <Layers size={22} color={panel === 'layers' ? color.paper : color.ink} />
          </Fab>
          <Fab label="Légende" onPress={() => setPanel(panel === 'legend' ? null : 'legend')} active={panel === 'legend'}>
            <Info size={22} color={panel === 'legend' ? color.paper : color.ink} />
          </Fab>
          {online ? (
            <View style={[{ backgroundColor: color.paper, borderRadius: radius.block, overflow: 'hidden' }, shadow.float]}>
              <MapBtn label="Zoomer" onPress={() => map.current?.send({ type: 'zoom', d: 1 })}>
                <Plus size={22} color={color.ink} />
              </MapBtn>
              <View style={{ height: 1, backgroundColor: color.rule }} />
              <MapBtn label="Dézoomer" onPress={() => map.current?.send({ type: 'zoom', d: -1 })}>
                <Minus size={22} color={color.ink} />
              </MapBtn>
            </View>
          ) : null}
          {online ? (
            <Fab label="Centrer sur ma position" onPress={() => map.current?.send({ type: 'locate' })}>
              <LocateFixed size={22} color={color.lea} />
            </Fab>
          ) : null}
        </View>

        {panel ? (
          <View style={[{ position: 'absolute', top: space.m, right: 76, width: 280, backgroundColor: color.paper, borderRadius: radius.sheet, padding: space.l, gap: space.m }, shadow.float]}>
            {panel === 'layers' ? (
              <>
                <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.ink }}>Fond de carte</Text>
                <View style={{ flexDirection: 'row', gap: space.s }}>
                  <BaseChoice label="Satellite" on={base === 'satellite'} onPress={() => setBase('satellite')} swatch="#3d5a3a" />
                  <BaseChoice label="Plan" on={base === 'plan'} onPress={() => setBase('plan')} swatch="#efe9dc" />
                </View>
                <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.ink, marginTop: 4 }}>Afficher</Text>
                <Switch label="Grille prévue" on={show.planned} onPress={() => setShow((s) => ({ ...s, planned: !s.planned }))} />
                <Switch label="Affleurements" on={show.outcrops} onPress={() => setShow((s) => ({ ...s, outcrops: !s.outcrops }))} />
              </>
            ) : (
              <>
                <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.ink }}>Légende</Text>
                <LegendRow sym={<Dot fill="#0B63B6" ring="#fff" />} label="Prélèvement validé" />
                <LegendRow sym={<Dot fill="#fff" ring="#0B63B6" />} label="Prélèvement reçu au siège" />
                <LegendRow sym={<Dot fill="#FFC800" ring="#1b1b1b" />} label="Prélèvement pas encore envoyé" />
                <LegendRow sym={<Dot fill="#C0392B" ring="#fff" />} label="Prélèvement à corriger" />
                <LegendRow sym={<Text style={{ fontFamily: font.bold, fontSize: 18, color: color.ink, transform: [{ rotate: '90deg' }] }}>⊥</Text>} label="Affleurement : trait = direction, petit trait = côté du pendage" />
                <LegendRow sym={<Dot fill="transparent" ring="#9AA5B1" small />} label="Point prévu de la grille" />
                <LegendRow sym={<Dot fill="#1f7ae0" ring="#fff" />} label="Ma position" />
              </>
            )}
          </View>
        ) : null}

        {/* Bottom: the selected record, or where to go next, and the main action */}
        <View style={{ position: 'absolute', left: space.m, right: space.m, bottom: space.m, gap: space.s, flexDirection: L.compact ? 'column' : 'row', alignItems: L.compact ? 'stretch' : 'flex-end' }} pointerEvents="box-none">
          <View style={{ flex: L.compact ? undefined : 1 }} pointerEvents="box-none">
            {sel ? (
              <View style={[{ backgroundColor: color.paper, borderRadius: radius.sheet, padding: space.l, gap: space.m }, shadow.float]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
                  <View style={{ width: 44, height: 44, borderRadius: radius.block, backgroundColor: color.leaTint, alignItems: 'center', justifyContent: 'center' }}>
                    {sel.kind === 'prelevement' ? <Shovel size={22} color={color.lea} /> : <Mountain size={22} color={color.lea} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: font.bold, fontSize: 17, color: color.ink }}>{sel.reference}</Text>
                    <Text style={{ fontFamily: font.body, fontSize: 14, color: color.inkSoft }} numberOfLines={1}>
                      {sel.kind === 'prelevement' ? `Sol ${labelOf(COLOURS, sel.soil?.colour ?? '').toLowerCase()}, ${sel.soil?.depthCm ?? '?'} cm` : `${labelOf(ROCK_TYPES, sel.outcrop?.rockType ?? '')}, direction ${sel.outcrop?.strike ?? '?'}°, pendage ${sel.outcrop?.dip ?? '?'}°`}
                    </Text>
                  </View>
                  <Pressable onPress={() => setSelId(null)} hitSlop={12} accessibilityLabel="Fermer" style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: color.ground, alignItems: 'center', justifyContent: 'center' }}>
                    <X size={18} color={color.inkSoft} />
                  </Pressable>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, flexWrap: 'wrap' }}>
                  <StatusTag point={sel} compact />
                  <Text style={{ fontFamily: font.body, fontSize: 13, color: color.inkMute }}>
                    {sel.geologist}, E {fmtCoord(sel.position.easting)} N {fmtCoord(sel.position.northing)}
                  </Text>
                </View>
                <Pressable onPress={() => router.push(`/fiche/${sel.id}`)} accessibilityRole="button" style={({ pressed }) => ({ height: 48, borderRadius: radius.block, backgroundColor: pressed ? color.leaTint : color.ground, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 })}>
                  <Text style={{ fontFamily: font.bold, fontSize: 16, color: color.lea }}>Ouvrir la fiche</Text>
                  <ChevronRight size={18} color={color.lea} />
                </Pressable>
              </View>
            ) : next && me ? (
              <View style={[{ alignSelf: 'flex-start', backgroundColor: color.paper, borderRadius: radius.round, paddingVertical: 10, paddingLeft: 12, paddingRight: 18, flexDirection: 'row', alignItems: 'center', gap: 10 }, shadow.float]}>
                <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: color.lea, alignItems: 'center', justifyContent: 'center' }}>
                  <Navigation size={17} color={color.paper} />
                </View>
                <View>
                  <Text style={{ fontFamily: font.body, fontSize: 12, color: color.inkSoft }}>Prochain point de la grille</Text>
                  <Text style={{ fontFamily: font.bold, fontSize: 16, color: color.ink }}>
                    {Math.round(next.distance)} m {DIR_FR[nextDir ?? 'N']}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
          <Pressable onPress={() => router.push('/fiche/nouvelle')} accessibilityRole="button" accessibilityLabel="Nouveau point" style={({ pressed }) => [{ height: 58, paddingHorizontal: 26, borderRadius: radius.round, backgroundColor: pressed ? color.leaDeep : color.lea, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, alignSelf: L.compact ? 'stretch' : 'flex-end' }, shadow.float]}>
            <Plus size={24} color={color.paper} strokeWidth={2.6} />
            <Text style={{ fontFamily: font.bold, fontSize: 17, color: color.paper }}>Nouveau point</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function Fab({ children, onPress, label, active }: { children: React.ReactNode; onPress: () => void; label: string; active?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [{ width: 52, height: 52, borderRadius: radius.block, backgroundColor: active ? color.lea : pressed ? color.ground : color.paper, alignItems: 'center', justifyContent: 'center' }, shadow.float]}>
      {children}
    </Pressable>
  );
}

function MapBtn({ children, onPress, label }: { children: React.ReactNode; onPress: () => void; label: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ width: 52, height: 50, backgroundColor: pressed ? color.ground : color.paper, alignItems: 'center', justifyContent: 'center' })}>
      {children}
    </Pressable>
  );
}

function BaseChoice({ label, on, onPress, swatch }: { label: string; on: boolean; onPress: () => void; swatch: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }} style={{ flex: 1, borderRadius: radius.block, borderWidth: 2, borderColor: on ? color.lea : color.rule, overflow: 'hidden' }}>
      <View style={{ height: 44, backgroundColor: swatch }} />
      <Text style={{ fontFamily: font.semibold, fontSize: 14, color: on ? color.lea : color.ink, textAlign: 'center', paddingVertical: 6 }}>{label}</Text>
    </Pressable>
  );
}

function Switch({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="switch" accessibilityState={{ checked: on }} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 }}>
      <Text style={{ fontFamily: font.medium, fontSize: 15, color: color.ink }}>{label}</Text>
      <View style={{ width: 44, height: 26, borderRadius: 13, backgroundColor: on ? color.lea : color.ruleStrong, padding: 3, alignItems: on ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: color.paper }} />
      </View>
    </Pressable>
  );
}

function Dot({ fill, ring, small }: { fill: string; ring: string; small?: boolean }) {
  const s = small ? 8 : 16;
  return <View style={{ width: s, height: s, borderRadius: s / 2, backgroundColor: fill, borderWidth: 2.5, borderColor: ring, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 1, elevation: 1 }} />;
}

function LegendRow({ sym, label }: { sym: React.ReactNode; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
      <View style={{ width: 22, alignItems: 'center' }}>{sym}</View>
      <Text style={{ flex: 1, fontFamily: font.body, fontSize: 14, color: color.inkSoft }}>{label}</Text>
    </View>
  );
}
