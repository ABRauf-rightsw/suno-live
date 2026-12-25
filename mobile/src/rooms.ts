import { useEffect, useState } from 'react';
import { api, Room, state, useSession } from './core';

/** Bring a conversation or room to the foreground. */
export function open(id: number) {
  const current = useSession.getState().active;
  if (current && current !== id) throw Error('Leave the active room first.');
  state({ active: id, mini: false });
}

export async function create(data: object) {
  if (useSession.getState().active) throw Error('Leave the active room first.');
  open(
    (
      await api.post(
        'rooms',
        data,
        data instanceof FormData
          ? { headers: { 'Content-Type': 'multipart/form-data' } }
          : undefined,
      )
    ).data.id,
  );
}

/** Join (or re-open) a room or conversation, with a password for private rooms. */
export async function enter(r: Room, password = '') {
  const current = useSession.getState().active;
  if (current === r.id) return state({ mini: false });
  if (current) throw Error('Leave the active room first.');
  await api.post('rooms/' + r.id + '/join', r.private ? { password } : {});
  open(r.id);
}

/** Debounced search term. */
export function useTerm(value: string) {
  const [term, setTerm] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setTerm(value.trim()), 300);
    return () => clearTimeout(timer);
  }, [value]);
  return value.trim() ? term : '';
}

export const parseTime = (v: string) =>
  Date.parse(v.includes('T') ? v : v.replace(' ', 'T') + 'Z');
