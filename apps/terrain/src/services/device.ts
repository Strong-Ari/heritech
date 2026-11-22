import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Location from 'expo-location';
import * as Network from 'expo-network';
import * as Battery from 'expo-battery';
import { Accelerometer } from 'expo-sensors';
import { toUtm, toLatLon } from '@/domain/geo';
import { DEMO_POSITION } from '@/data/seed';

/** Battery level 0..100, or null where the platform cannot tell (web preview). */
export function useBattery(): number | null {
  const [pct, setPct] = useState<number | null>(null);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let sub: { remove: () => void } | null = null;
    Battery.getBatteryLevelAsync()
      .then((l) => setPct(l >= 0 ? Math.round(l * 100) : null))
      .catch(() => {});
    try {
      sub = Battery.addBatteryLevelListener(({ batteryLevel }) => setPct(batteryLevel >= 0 ? Math.round(batteryLevel * 100) : null));
    } catch {}
    return () => sub?.remove();
  }, []);
  return pct;
}

/** Online when the device has a working internet route. */
export function useOnline(): boolean {
  const s = Network.useNetworkState();
  return Boolean(s.isConnected && s.isInternetReachable !== false);
}

export interface Fix {
  lat: number;
  lon: number;
  easting: number;
  northing: number;
  rl: number | null;
  accuracy: number;
}

/**
 * Averages GPS fixes while `active`, weighting each by 1/accuracy².
 * Falls back to a simulated converging fix where no GPS exists (web preview, emulator).
 */
export function useAveragedFix(active: boolean) {
  const [fix, setFix] = useState<Fix | null>(null);
  const [samples, setSamples] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const acc = useRef({ w: 0, e: 0, n: 0, z: 0, zw: 0, best: Infinity, count: 0 });

  useEffect(() => {
    if (!active) return;
    acc.current = { w: 0, e: 0, n: 0, z: 0, zw: 0, best: Infinity, count: 0 };
    setSamples(0);
    let sub: Location.LocationSubscription | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;

    const push = (lat: number, lon: number, alt: number | null, a: number) => {
      const { easting, northing } = toUtm(lat, lon);
      const w = 1 / Math.max(a, 1) ** 2;
      const s = acc.current;
      s.w += w;
      s.e += easting * w;
      s.n += northing * w;
      if (alt != null) {
        s.z += alt * w;
        s.zw += w;
      }
      s.count += 1;
      // averaged precision improves roughly with sqrt(n), bounded by the best single fix
      const avgAcc = Math.max(1.2, Math.min(a, s.best) / Math.sqrt(Math.min(s.count, 30) / 3 + 0.67));
      s.best = Math.min(s.best, a);
      const e = s.e / s.w;
      const n = s.n / s.w;
      const ll = toLatLon(e, n);
      setFix({ lat: ll.lat, lon: ll.lon, easting: e, northing: n, rl: s.zw ? s.z / s.zw : null, accuracy: avgAcc });
      setSamples(s.count);
    };

    const simulate = () => {
      let k = 0;
      timer = setInterval(() => {
        k += 1;
        const a = Math.max(2.5, 24 / (1 + k * 0.35));
        const ll = toLatLon(DEMO_POSITION.easting + (Math.random() - 0.5) * a, DEMO_POSITION.northing + (Math.random() - 0.5) * a);
        push(ll.lat, ll.lon, 231 + Math.random(), a);
      }, 700);
    };

    (async () => {
      if (Platform.OS === 'web') return simulate();
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setError('Autorisez la localisation pour utiliser le GPS de la tablette.');
        return;
      }
      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 },
        (loc) => push(loc.coords.latitude, loc.coords.longitude, loc.coords.altitude, loc.coords.accuracy ?? 30),
        () => setError('Le GPS de la tablette ne répond pas. Saisissez la position du GPS LEA.'),
      );
    })();

    return () => {
      sub?.remove();
      if (timer) clearInterval(timer);
    };
  }, [active]);

  return { fix, samples, error };
}

/** Live position for the map (light, low-frequency). */
export function useLivePosition() {
  const [pos, setPos] = useState<{ easting: number; northing: number; accuracy: number } | null>(null);
  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    if (Platform.OS === 'web') {
      setPos({ ...DEMO_POSITION, accuracy: 6 });
      return;
    }
    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return;
      sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 4000, distanceInterval: 3 }, (l) => {
        const u = toUtm(l.coords.latitude, l.coords.longitude);
        setPos({ ...u, accuracy: l.coords.accuracy ?? 20 });
      });
    })();
    return () => sub?.remove();
  }, []);
  return pos;
}

/** Compass heading (degrees from true north when available). */
export function useHeading(active: boolean) {
  const [heading, setHeading] = useState<number | null>(null);
  useEffect(() => {
    if (!active || Platform.OS === 'web') return;
    let sub: Location.LocationSubscription | null = null;
    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return;
      sub = await Location.watchHeadingAsync((h) => setHeading(h.trueHeading >= 0 ? h.trueHeading : h.magHeading));
    })();
    return () => sub?.remove();
  }, [active]);
  return heading;
}

/** Clinometer: tilt of the tablet from horizontal, in degrees (lay it on the bedding plane). */
export function useTilt(active: boolean) {
  const [tilt, setTilt] = useState<number | null>(null);
  useEffect(() => {
    if (!active || Platform.OS === 'web') return;
    Accelerometer.setUpdateInterval(250);
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      const g = Math.sqrt(x * x + y * y + z * z) || 1;
      setTilt((Math.acos(Math.min(1, Math.abs(z) / g)) * 180) / Math.PI);
    });
    return () => sub.remove();
  }, [active]);
  return tilt;
}
