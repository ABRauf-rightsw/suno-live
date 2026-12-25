import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, StyleSheet, Text, View } from 'react-native';
import { api, Detail, run, Room, useData } from '../core';
import { Icon } from '../Art';
import { Aurora, Equalizer, Ripple, Rise } from '../fx';
import { useTerm } from '../rooms';
import { openSettings, VoiceState } from '../Voice';
import { s, Btn, Card, Field, Info, avatarUri } from '../ui';
import { coverFor, display, glow, hexAlpha, palette } from '../theme';

export type Message = Detail['messages'][number];

export const nameOf = (room: Room, uid: number) =>
  room.members.find(p => p.user_id === uid)?.user.name || 'Member';
export const personOf = (room: Room, uid: number) =>
  room.members.find(p => p.user_id === uid)?.user;

export const stamp = (v: string) => {
  const d = new Date(v.includes('T') ? v : v.replace(' ', 'T') + 'Z');
  return isNaN(d.getTime()) ? v : d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
};

/** Older pages of a conversation, loaded on demand. */
export function useHistory(path: string, data: Detail) {
  const [older, prepend] = useState<Message[]>([]);
  const [more, showMore] = useState(true);
  const all = useMemo(() => [...older, ...data.messages], [older, data.messages]);
  const earlier = async () => {
    const list = (
      await api.get<Message[]>(path + '/messages?before=' + (older[0] || data.messages[0]).id)
    ).data;
    prepend([...list, ...older]);
    showMore(list.length === 80);
  };
  const drop = (id: number) => prepend(items => items.filter(x => x.id !== id));
  return { all, earlier, canLoad: more && data.messages.length >= 80, drop };
}

export function confirmDelete(roomId: number, m: Message, done: (id: number) => void) {
  Alert.alert('Remove message?', 'This deletes the message for everyone.', [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Delete',
      style: 'destructive',
      onPress: () => {
        run(async () => {
          await api.delete('conversations/' + roomId + '/messages/' + m.id);
          done(m.id);
        });
      },
    },
  ]);
}

export function MessageSearch({ room }: { room: Room }) {
  const [value, setValue] = useState('');
  const term = useTerm(value);
  const [cursors, setCursors] = useState<number[]>([]);
  const before = cursors[cursors.length - 1];
  const ready = !!term && term === value.trim();
  const results = useData<Message[]>(
    'rooms/' + room.id + '/messages?q=' + encodeURIComponent(term) + (before ? '&before=' + before : ''),
    ready,
  );
  return (
    <View style={s.stack}>
      <Field
        icon="search"
        placeholder="Find text in this chat"
        maxLength={100}
        autoFocus
        value={value}
        onChangeText={v => {
          setValue(v);
          setCursors([]);
        }}
      />
      {ready && (
        <>
          {results.isLoading ? (
            <ActivityIndicator color={palette.iris} />
          ) : results.error ? (
            <Btn quiet icon="refresh-cw" label="Retry search" on={() => results.refetch()} />
          ) : !results.data?.length ? (
            <Info>No matching messages</Info>
          ) : null}
          {!results.error &&
            results.data
              ?.slice()
              .reverse()
              .map((m, i) => (
                <Rise key={m.id} index={i}>
                  <Card style={styles.hit}>
                    <Text style={styles.hitName}>{nameOf(room, m.user_id) + ' · ' + stamp(m.created_at)}</Text>
                    <Text selectable style={s.body}>
                      {m.body}
                    </Text>
                  </Card>
                </Rise>
              ))}
          <View style={s.row}>
            {!!before && <Btn quiet size="sm" label="Newer matches" on={() => setCursors(cursors.slice(0, -1))} />}
            {results.data?.length === 80 && (
              <Btn quiet size="sm" label="Older matches" on={() => setCursors([...cursors, results.data![0].id])} />
            )}
          </View>
        </>
      )}
    </View>
  );
}

const phaseColor: Record<VoiceState['phase'], string> = {
  authorizing: palette.amber,
  joining: palette.amber,
  connected: palette.mint,
  reconnecting: palette.amber,
  failed: palette.red,
};

/** Honest voice status: only says connected when Agora confirms the join. */
export function VoiceChip({ voice }: { voice: VoiceState & { retry: () => void } }) {
  const color = phaseColor[voice.phase];
  const busy = voice.phase === 'authorizing' || voice.phase === 'joining' || voice.phase === 'reconnecting';
  return (
    <View
      style={[styles.chip, { borderColor: hexAlpha(color, 0.45), backgroundColor: hexAlpha(color, 0.1) }]}
      accessibilityLiveRegion="polite"
      accessibilityLabel={voice.message + (voice.detail ? '. ' + voice.detail : '')}
    >
      <View style={styles.chipHead}>
        <View style={styles.dotWrap}>
          {busy && <Ripple size={14} color={color} rings={1} speed={1200} />}
          {voice.phase === 'connected' ? (
            <Equalizer color={color} height={12} bars={3} active={voice.canPublish && !voice.muted} />
          ) : (
            <View style={[styles.dot, { backgroundColor: color, boxShadow: glow(color, 0.9, 6) }]} />
          )}
        </View>
        <Text style={[styles.chipText, { color }]} numberOfLines={2}>
          {voice.phase === 'connected'
            ? voice.canPublish
              ? voice.muted
                ? 'On mic · muted'
                : 'On mic · live'
              : 'Listening'
            : voice.message}
        </Text>
        {voice.phase === 'failed' && voice.retriable && (
          <Btn size="sm" quiet icon="refresh-cw" label="Retry" on={voice.retry} />
        )}
      </View>
      {!!voice.detail && <Text style={styles.detail}>{voice.detail}</Text>}
      {voice.micBlocked && (
        <View style={styles.chipHead}>
          <Icon name="mic-off" size={14} color={palette.amber} />
          <Text style={styles.detail}>Microphone access is off, so you can listen but not speak.</Text>
          <Btn size="sm" quiet label="Settings" on={openSettings} />
        </View>
      )}
    </View>
  );
}

/** Blurred room cover (or its stable gradient) under an aurora. */
export function Backdrop({ room }: { room: Room }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Aurora tint="room" />
      {room.cover ? (
        <Image source={{ uri: avatarUri(room.cover) }} blurRadius={22} style={[StyleSheet.absoluteFill, styles.cover]} />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.tint, { backgroundImage: coverFor(room.id) }]} />
      )}
      <View style={[StyleSheet.absoluteFill, styles.shade]} />
    </View>
  );
}

const styles = StyleSheet.create({
  hit: { padding: 12, gap: 4 },
  hitName: { color: palette.iris, fontSize: 12.5, ...display('semi') },
  chip: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, gap: 6 },
  chipHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dotWrap: { width: 16, height: 16, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { flex: 1, fontSize: 13, ...display('semi') },
  detail: { flex: 1, color: palette.soft, fontSize: 12, lineHeight: 17 },
  cover: { opacity: 0.55 },
  tint: { opacity: 0.32 },
  shade: {
    backgroundImage:
      'linear-gradient(180deg, rgba(7,3,14,0.55) 0%, rgba(7,3,14,0.35) 35%, rgba(7,3,14,0.88) 100%)',
  },
});
