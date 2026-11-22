import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Crypto from 'expo-crypto';
import { Camera, Images, Mountain, Shovel } from 'lucide-react-native';
import { color, font, radius, space } from '@/theme/tokens';
import { Header, Page } from '@/components/chrome';
import { Button, Notice, Section, T } from '@/components/ui';
import { useApp } from '@/store/app';
import { useLayout } from '@/theme/layout';
import { useOnline } from '@/services/device';
import { scanSheet, type ScanResult, type SheetType } from '@/services/ai';
import { SOIL_COLUMNS, OUTCROP_COLUMNS } from '@/services/exchange';
import { saveKey } from '@/data/persist';
import { toLatLon } from '@/domain/geo';

const LOW = 0.7; // below this, the cell is flagged for the geologist to check

export default function Scan() {
  const online = useOnline();
  const [type, setType] = useState<SheetType>('geochimie');
  const [uri, setUri] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const L = useLayout();

  const columns = (type === 'geochimie' ? SOIL_COLUMNS.slice(0, 20) : OUTCROP_COLUMNS.slice(0, 10)).filter((c) => !['Date', 'Geologist'].includes(c));

  const get = async (from: 'camera' | 'library') => {
    setError(null);
    if (from === 'camera') {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) return setError('La caméra est refusée. Autorisez-la dans les réglages de la tablette.');
    }
    const r = from === 'camera' ? await ImagePicker.launchCameraAsync({ quality: 0.85 }) : await ImagePicker.launchImageLibraryAsync({ quality: 0.85, mediaTypes: ['images'] });
    if (r.canceled || !r.assets[0]) return;
    const u = r.assets[0].uri;
    setUri(u);
    setResult(null);
    setReading(true);
    try {
      const res = await scanSheet(u, type, online);
      setResult(res);
      const row = res.rows[0] ?? {};
      setValues(Object.fromEntries(columns.map((c) => [c, row[c]?.value ?? ''])));
    } catch (e: any) {
      setError(e?.message ?? 'La lecture a échoué. Réessayez avec une photo plus nette.');
    } finally {
      setReading(false);
    }
  };

  const confidence = (c: string) => result?.rows[0]?.[c]?.confidence ?? 1;
  const toCheck = result?.rows.length ? columns.filter((c) => confidence(c) < LOW).length : 0;

  const createRecord = () => {
    const v = values;
    const kind = type === 'geochimie' ? 'prelevement' : 'affleurement';
    const ref = useApp.getState().nextReference(kind);
    const E = parseFloat(v.Easting);
    const N = parseFloat(v.Northing);
    const hasPos = Number.isFinite(E) && Number.isFinite(N);
    const ll = hasPos ? toLatLon(E, N) : null;
    const yes = (x?: string) => !!x && !['', '0', 'non', 'no', 'n'].includes(x.trim().toLowerCase());
    const num = (x?: string) => (x && Number.isFinite(parseFloat(x)) ? parseFloat(x) : null);
    saveKey('scanPrefill', {
      id: Crypto.randomUUID(),
      kind,
      reference: (kind === 'prelevement' ? v['GPS WPT ID'] : v['Sampling ID']) || ref.reference,
      position: hasPos && ll ? { lat: ll.lat, lon: ll.lon, easting: E, northing: N, rl: num(v['RL (m)'] ?? v.RL), accuracy: null, source: 'gps_lea', wptId: v['GPS WPT ID'] || undefined } : null,
      soil:
        kind === 'prelevement'
          ? { sampleNo: v['Sample N°'] || ref.sampleNo, downSlope: v['Down slope direction'] ?? '', weightKg: num(v['Weight (kg)']), depthCm: num(v['Depth (cm)']), colour: v.Colour ?? '', soilType: v.Type ?? '', moist: v.Moist ?? '', quartz: v.Quartz ?? '', oc: yes(v['O/C']), sc: yes(v['S/C']), ox: yes(v.OX), regolith: v['Regolith regime'] ?? '', landscape: v['Landscape location'] ?? '', vegetation: v.Vegetation ?? '', vegetationDetail: '', termiteria: yes(v.Termiteria) }
          : undefined,
      outcrop: kind === 'affleurement' ? { rockType: v['Rock Type'] ?? '', strike: num(v.Strike), dip: num(v.Dip), nature: v.Nature ?? '' } : undefined,
      comment: v.Comments ?? v.Comment ?? '',
      scanSource: uri,
    });
    router.replace('/fiche/nouvelle?prefill=1');
  };

  return (
    <Page header={<Header back title="Scanner une fiche" subtitle="L’IA lit, vous vérifiez" />}>
      {!uri ? (
        <>
          <Section style={{ gap: space.m }}>
            <T kind="heading">Quel modèle de fiche ?</T>
            <View style={{ flexDirection: L.compact ? 'column' : 'row', gap: space.m }}>
              <SheetChoice on={type === 'geochimie'} title="Géochimie sol" Icon={Shovel} onPress={() => setType('geochimie')} />
              <SheetChoice on={type === 'cartographie'} title="Cartographie géologique" Icon={Mountain} onPress={() => setType('cartographie')} />
            </View>
          </Section>
          <Section style={{ gap: space.l }}>
            <T>Posez la fiche à plat, à l’ombre, et cadrez tout le tableau. Une ligne de fiche donne une fiche numérique.</T>
            <View style={{ flexDirection: L.compact ? 'column' : 'row', gap: space.m }}>
              <Button label="Photographier la fiche" icon={<Camera size={22} color={color.ink} />} onPress={() => get('camera')} style={L.compact ? undefined : { flex: 2 }} size="l" />
              <Button kind="secondary" label="Choisir une photo" icon={<Images size={22} color={color.lea} />} onPress={() => get('library')} style={L.compact ? undefined : { flex: 1 }} size="l" />
            </View>
          </Section>
        </>
      ) : null}

      {uri ? (
        <View style={{ flexDirection: L.compact ? 'column' : 'row', gap: space.l, alignItems: L.compact ? 'stretch' : 'flex-start' }}>
          <SheetPreview uri={uri} reading={reading} w={L.compact ? L.inner : 300} />
          <View style={{ flex: L.compact ? undefined : 1, gap: space.m }}>
            {reading ? (
              <>
                <Text style={{ fontFamily: font.bold, fontSize: 21, color: color.ink }}>Lecture de la fiche</Text>
                <T kind="soft">{online ? 'Les colonnes et les codes de LEA sont reconnus un par un.' : 'Hors ligne.'}</T>
              </>
            ) : result ? (
              <>
                {result.mode === 'demonstration' ? <Notice tone="info" text={result.note ?? 'Mode démonstration.'} /> : null}
                {result.mode === 'en_attente' ? <Notice tone="warn" text={result.note ?? 'En attente de réseau.'} /> : null}
                {result.rows.length ? (
                  <Text style={{ fontFamily: font.semibold, fontSize: 18, color: toCheck ? color.pending : color.forest }}>
                    {toCheck ? `${toCheck} case${toCheck > 1 ? 's' : ''} à vérifier, surlignée${toCheck > 1 ? 's' : ''} en jaune` : 'Toutes les cases ont été lues avec confiance'}
                  </Text>
                ) : null}
              </>
            ) : null}
            {error ? <Notice tone="warn" text={error} /> : null}
            {!reading ? (
              <Button
                kind="quiet"
                label="Reprendre une autre photo"
                onPress={() => {
                  setUri(null);
                  setResult(null);
                }}
              />
            ) : null}
          </View>
        </View>
      ) : null}

      {result && result.rows.length ? (
        <Section style={{ gap: 0 }}>
          {columns.map((c) => {
            const low = confidence(c) < LOW;
            return (
              <View key={c} style={{ flexDirection: L.compact ? 'column' : 'row', alignItems: L.compact ? 'stretch' : 'center', gap: L.compact ? 4 : space.l, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: color.rule }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: L.compact ? undefined : 230 }}>
                  <Text style={{ fontFamily: font.medium, fontSize: 15, color: color.inkSoft }}>{c}</Text>
                  {L.compact ? <Conf low={low} v={confidence(c)} /> : null}
                </View>
                <TextInput
                  value={values[c] ?? ''}
                  onChangeText={(t) => setValues((x) => ({ ...x, [c]: t }))}
                  style={{ flex: L.compact ? undefined : 1, height: 50, borderRadius: radius.input, paddingHorizontal: space.m, fontFamily: font.bold, fontSize: 17, color: color.ink, backgroundColor: low ? color.tapeTint : color.ground, borderWidth: low ? 2 : 0, borderColor: color.tape }}
                  accessibilityLabel={c}
                />
                {!L.compact ? <Conf low={low} v={confidence(c)} /> : null}
              </View>
            );
          })}
        </Section>
      ) : null}

      {result && !reading ? (
        <Button label={result.rows.length ? 'Créer la fiche avec ces valeurs' : 'Saisir la fiche à la main'} onPress={createRecord} size="l" />
      ) : null}
    </Page>
  );
}

function SheetChoice({ on, title, Icon, onPress }: { on: boolean; title: string; Icon: any; onPress: () => void }) {
  return (
    <Button kind={on ? 'blue' : 'secondary'} label={title} icon={<Icon size={22} color={on ? color.paper : color.ink} />} onPress={onPress} style={{ flex: 1 }} size="l" />
  );
}

/** The photo, with the reading line sweeping down it while the AI works. */
function SheetPreview({ uri, reading, w }: { uri: string; reading: boolean; w: number }) {
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!reading) return;
    const loop = Animated.loop(Animated.sequence([Animated.timing(y, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: true }), Animated.timing(y, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: true })]));
    loop.start();
    return () => loop.stop();
  }, [reading, y]);
  const H = Math.min(300, w);
  return (
    <View style={{ width: w, height: H, borderRadius: radius.block, overflow: 'hidden', backgroundColor: color.rule }}>
      <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
      {reading ? (
        <>
          <View style={{ ...StyleFill, backgroundColor: 'rgba(0,0,0,0.25)' }} />
          <Animated.View style={{ position: 'absolute', left: 0, right: 0, height: 4, backgroundColor: color.lea, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [0, H - 4] }) }] }} />
        </>
      ) : null}
    </View>
  );
}
const StyleFill = { position: 'absolute' as const, left: 0, right: 0, top: 0, bottom: 0 };

function Conf({ low, v }: { low: boolean; v: number }) {
  return <Text style={{ minWidth: 90, fontFamily: font.semibold, fontSize: 14, color: low ? color.pending : color.inkMute, textAlign: 'right' }}>{low ? 'À vérifier' : `Lu à ${Math.round(v * 100)} %`}</Text>;
}
