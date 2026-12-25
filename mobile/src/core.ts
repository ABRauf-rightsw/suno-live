import axios from 'axios';
import { AppState } from 'react-native';
import { create } from 'zustand';
import * as Keychain from 'react-native-keychain';
import Config from 'react-native-config';
import Pusher from 'pusher-js';
import { useEffect } from 'react';
import { focusManager, QueryClient, useQuery } from '@tanstack/react-query';
export type Person = {
  tier?: 'VIP' | 'SVIP';
  is_host?: number;
  id: number;
  name: string;
  username: string;
  country: string;
  suno_id: number;
  verified: boolean;
  bio?: string;
  show_gender: boolean;
  avatar?: string;
};
export type Member = {
  user: Person;
  user_id: number;
  seat: number | null;
  requested: number | null;
  moderator: boolean;
  muted: boolean;
  accepted: boolean;
  read_id: number;
};
export type Room = {
  answered_at?: string;
  closed_at?: string;
  created_at: string;
  unread?: number;
  bookmarked?: number;
  preview?: string;
  silent?: number;
  id: number;
  name: string;
  owner_id: number;
  owner: Person;
  members: Member[];
  kind: string;
  chat: boolean;
  seats: number;
  country: string;
  category: string;
  featured: boolean;
  official: boolean;
  cover?: string;
  description?: string;
  members_count: number;
  private: boolean;
  announcement?: string;
};
export type Detail = {
  silent: boolean;
  pinned?: string;
  room: Room;
  locks: number[];
  messages: {
    id: number;
    user_id: number;
    body: string;
    image: boolean;
    created_at: string;
  }[];
};
/** A gift someone sent in a room, as broadcast to everyone in it. */
export type GiftEvent = {
  room: number;
  at: number;
  gift?: number;
  name?: string;
  count?: number;
  from?: string;
  sender?: number;
  to?: string;
};
type State = {
  typing?: number;
  gift?: GiftEvent;
  token: string;
  active?: number;
  mini: boolean;
  online: boolean;
};
export const useSession = create<State>(() => ({
  token: '',
  mini: false,
  online: false,
}));
export const state = useSession.setState;
export const cache = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 15000 } },
});
export const api = axios.create({
  baseURL: Config.API_BASE_URL,
  timeout: 18000,
  headers: { Accept: 'application/json' },
});
api.interceptors.request.use(c => {
  const token = useSession.getState().token;
  if (token) c.headers.Authorization = 'Bearer ' + token;
  return c;
});
api.interceptors.response.use(r => {
  const path = r.config.url || '';
  if (
    r.config.method !== 'get' &&
    !['presence', 'auth/login', 'auth/register'].includes(path) &&
    !path.startsWith('agora/') &&
    !path.endsWith('/typing')
  ) {
    const root = path.split('/')[0];
    const invalidate = (match: string) =>
      cache.invalidateQueries({
        predicate: query => String(query.queryKey[0]).startsWith(match),
      });
    if (root === 'bookmarks') invalidate('rooms?');
    else if (['rooms', 'groups', 'conversations'].includes(root)) {
      invalidate('calls');
      invalidate('rooms/');
      invalidate('rooms?');
    } else if (root === 'users') {
      invalidate('users');
      invalidate('rooms');
      invalidate('relationships');
      invalidate('friends');
    } else if (root === 'transfers' || root === 'hosts' || root === 'agencies')
      invalidate('agencies');
    else if (root === 'wallet') {
      invalidate('wallet');
      invalidate('profile');
      invalidate('levels');
      invalidate('rankings');
    } else if (root === 'auth') invalidate('auth/sessions');
    else invalidate(root);
  }
  return r;
});
api.interceptors.response.use(undefined, (error: unknown) => {
  const { token } = useSession.getState();
  if (
    token &&
    axios.isAxiosError(error) &&
    error.response?.status === 401 &&
    error.config?.headers.Authorization === 'Bearer ' + token
  ) {
    run(() => session(''));
  }
  return Promise.reject(error);
});
export async function session(token: string) {
  if (token) {
    await Keychain.setGenericPassword('suno', token, {
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } else {
    state({
      token,
      mini: false,
      active: undefined,
      online: false,
      typing: undefined,
      gift: undefined,
    });
    cache.clear();
    await Keychain.resetGenericPassword();
    return;
  }
  cache.clear();
  state({
    token,
    mini: false,
    active: undefined,
    online: false,
    typing: undefined,
    gift: undefined,
  });
}
export function useData<T>(path: string, enabled = true) {
  const connected = useSession(s => s.online);
  const interval =
    path === 'calls' || /^rooms\/\d+$/.test(path)
      ? 12000
      : path.startsWith('rooms?')
      ? 30000
      : false;
  return useQuery<T>({
    refetchInterval: connected ? false : interval,
    queryKey: [path],
    enabled,
    queryFn: async ({ signal }) => (await api.get(path, { signal })).data,
  });
}
export function explain(e: unknown) {
  if (axios.isAxiosError(e)) {
    if (e.response?.data?.message) return String(e.response.data.message);
    if (!e.response)
      return e.code === 'ECONNABORTED'
        ? 'Suno Live is taking too long to answer. Try again.'
        : 'Can’t reach Suno Live. Check your internet connection.';
    return e.message;
  }
  return e instanceof Error ? e.message : String(e);
}
export type Toast = { id: number; kind: 'error' | 'success' | 'info'; text: string };
export const useToasts = create<{ items: Toast[] }>(() => ({ items: [] }));
let toastId = 0;
/** Show a short animated message at the top of the screen. */
export function notify(text: string, kind: Toast['kind'] = 'info') {
  const id = ++toastId;
  useToasts.setState(t => ({ items: [...t.items.slice(-2), { id, kind, text }] }));
  setTimeout(
    () => useToasts.setState(t => ({ items: t.items.filter(x => x.id !== id) })),
    kind === 'error' ? 4200 : 2800,
  );
}
export async function run(fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (e) {
    if ((e as { code?: string })?.code === 'OPERATION_CANCELED') return;
    notify(explain(e), 'error');
  }
}
export function useLive(id?: number) {
  const token = useSession(s => s.token);
  const room = useSession(s => s.active);
  useEffect(() => {
    if (!id || !token) return;
    const update = () => {
      api.post('presence', { room }).catch(() => undefined);
    };
    update();
    const timer = setInterval(update, 45000);
    return () => clearInterval(timer);
  }, [id, room, token]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => {
      focusManager.setFocused(s === 'active');
      if (s === 'active') cache.invalidateQueries();
    });
    const key = Config.REVERB_APP_KEY;
    if (!id || !token || !key) return () => sub.remove();
    const client = new Pusher(key, {
      cluster: 'mt1',
      wsHost: Config.REVERB_HOST,
      wsPort: Number(Config.REVERB_PORT),
      wssPort: Number(Config.REVERB_PORT),
      enabledTransports: ['ws', 'wss'],
      forceTLS: Config.REVERB_SCHEME === 'https',
      channelAuthorization: {
        endpoint: Config.API_BASE_URL + '/broadcasting/auth',
        transport: 'ajax',
        headers: {
          Authorization: 'Bearer ' + token,
          Accept: 'application/json',
        },
      },
    });
    const channel = client.subscribe('private-user.' + id);
    channel.bind('pusher:subscription_succeeded', () => {
      state({ online: true });
      cache.invalidateQueries();
    });
    let typingTimer: ReturnType<typeof setTimeout> | undefined;
    channel.bind('changed', (e: { topic: string; id: number; detail?: Omit<GiftEvent, 'room' | 'at'> }) => {
      if (e.topic === 'social')
        cache.invalidateQueries({ queryKey: ['relationships'] });
      if (e.topic === 'typing') {
        state({ typing: e.id });
        clearTimeout(typingTimer);
        typingTimer = setTimeout(() => state({ typing: undefined }), 2500);
        return;
      }
      if (e.topic === 'gift') state({ gift: { ...e.detail, room: e.id, at: Date.now() } });
      cache.invalidateQueries({
        predicate: q =>
          q.queryKey[0] === 'rooms/' + e.id ||
          String(q.queryKey[0]).startsWith('rooms/' + e.id + '/messages?'),
      });
      cache.invalidateQueries({ queryKey: ['battles/' + e.id] });
      cache.invalidateQueries({
        predicate: q => String(q.queryKey[0]).startsWith('rooms?inbox'),
      });
      cache.invalidateQueries({ queryKey: ['calls'] });
      cache.invalidateQueries({ queryKey: ['notifications'] });
      if (e.topic === 'wallet')
        cache.invalidateQueries({ queryKey: ['wallet'] });
    });
    client.connection.bind(
      'state_change',
      ({ current }: { current: string }) => {
        if (current !== 'connected') state({ online: false });
      },
    );
    return () => {
      sub.remove();
      clearTimeout(typingTimer);
      client.disconnect();
      state({ online: false, typing: undefined });
    };
  }, [id, token]);
}
