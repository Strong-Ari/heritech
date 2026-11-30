/**
 * Client de l'API du siège (apps/api). Tout échoue proprement hors réseau :
 * la tablette garde ses fiches et réessaie plus tard.
 */
import { loadKey, saveKey } from '@/data/persist';

/** Serveur du siège en ligne (Render), relié à la base Supabase. Une variable d'environnement peut le remplacer. */
export const DEFAULT_API_URL = (process.env.EXPO_PUBLIC_API_URL as string | undefined) ?? 'https://heritech-ew5f.onrender.com/api/v1';

export interface ApiUser {
  id: number;
  username: string;
  name: string;
  team: string | null;
  role: 'geologue' | 'superviseur' | 'communication' | 'admin';
}
export interface Session {
  token: string;
  user: ApiUser;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const getApiUrl = () => (loadKey<string>('apiUrl') ?? DEFAULT_API_URL).replace(/\/+$/, '');
export const setApiUrl = (u: string) => saveKey('apiUrl', u.trim().replace(/\/+$/, ''));
export const getSession = () => loadKey<Session>('session');
export const setSession = (s: Session | null) => saveKey('session', s);

async function request<T>(method: 'GET' | 'POST', path: string, body?: unknown, timeoutMs = 15000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const token = getSession()?.token;
  try {
    const res = await fetch(getApiUrl() + path, {
      method,
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new ApiError(res.status, json?.error ?? `Erreur ${res.status}`);
    return json as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, 'Le serveur du siège ne répond pas.');
  } finally {
    clearTimeout(timer);
  }
}

export async function apiLogin(username: string, password: string): Promise<Session> {
  // le serveur gratuit s'endort : le premier appel peut prendre jusqu'à une minute
  const s = await request<Session>('POST', '/auth/login', { username, password }, 70000);
  setSession(s);
  return s;
}

export interface PushResult {
  accepted: string[];
  unchanged: string[];
  rejected: { id: string | null; reason: string }[];
  serverSeq: number;
}
export interface Decision {
  id: string;
  version: number;
  validation: 'en_attente' | 'validee' | 'a_corriger';
  supervisorComment: string | null;
}

export const apiPush = (payload: unknown) => request<PushResult>('POST', '/sync/push', payload, 60000);
export const apiPull = (since: number) => request<{ decisions: Decision[]; serverSeq: number; epoch: string }>('GET', `/sync/pull?since=${since}`, undefined, 60000);
