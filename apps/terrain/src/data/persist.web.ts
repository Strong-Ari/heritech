// Web preview only (design review in a browser). The tablet uses SQLite.
export function loadKey<T>(key: string): T | null {
  try {
    const v = globalThis.localStorage?.getItem('heritech:' + key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}
export function saveKey(key: string, value: unknown): void {
  try {
    globalThis.localStorage?.setItem('heritech:' + key, JSON.stringify(value));
  } catch {}
}
export function clearAll(): void {
  try {
    Object.keys(globalThis.localStorage ?? {}).filter((k) => k.startsWith('heritech:')).forEach((k) => globalThis.localStorage.removeItem(k));
  } catch {}
}
