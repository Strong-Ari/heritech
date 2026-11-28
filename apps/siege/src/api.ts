import { create } from 'zustand';

/**
 * Connexion à l'API du siège (apps/api).
 * VITE_API_URL=demo : mode démonstration sans serveur (données dans le navigateur).
 */
const RAW = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:4000/api/v1';
export const DEMO = RAW === 'demo';
export const API_URL = RAW.replace(/\/+$/, '');

export interface Me {
  id: number;
  username: string;
  name: string;
  team: string | null;
  role: 'geologue' | 'superviseur' | 'communication' | 'admin';
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const KEY = 'heritech-siege-session';
const saved = (): { token: string; user: Me } | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
};

interface AuthState {
  token: string | null;
  user: Me | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

export const useAuth = create<AuthState>((set) => ({
  token: saved()?.token ?? null,
  user: saved()?.user ?? null,
  login: async (username, password) => {
    const s = await call<{ token: string; user: Me }>('POST', '/auth/login', { username, password });
    if (s.user.role === 'geologue') throw new ApiError(403, 'Ce compte est réservé à la tablette. Utilisez un compte du siège.');
    localStorage.setItem(KEY, JSON.stringify(s));
    set({ token: s.token, user: s.user });
  },
  logout: () => {
    localStorage.removeItem(KEY);
    set({ token: null, user: null });
  },
}));

export async function call<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const token = useAuth.getState().token;
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Le serveur du siège ne répond pas. Lancez-le avec « npm run api ».');
  }
  const json = await res.json().catch(() => null);
  if (res.status === 401 && token) useAuth.getState().logout();
  if (!res.ok) throw new ApiError(res.status, json?.error ?? `Erreur ${res.status}`);
  return json as T;
}
