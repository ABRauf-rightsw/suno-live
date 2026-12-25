import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, Detail, Person, explain, state, useData, useSession } from '../core';
import { Aurora, Skeleton } from '../fx';
import { s, Btn } from '../ui';
import { palette } from '../theme';
import { LiveRoom, MiniBar } from './LiveRoom';
import { ChatView } from './Chat';
import { CallView } from './CallView';

export function Stage({ id, user }: { id: number; user: Person }) {
  const mini = useSession(a => a.mini);
  const path = 'rooms/' + id;
  const query = useData<Detail>(path);
  const data = query.data,
    r = data?.room,
    me = r?.members.find(m => m.user_id === user.id);
  const last = data?.messages[data.messages.length - 1]?.id;
  useEffect(() => {
    if (!mini && last && me && me.read_id < last && r?.kind !== 'room') {
      api.post(path + '/read', { through: last }).catch(() => undefined);
    }
  }, [mini, last, me, path, r?.kind]);
  const close = async () => {
    try {
      if (r && (r.kind === 'room' || r.kind === 'call')) await api.post(path + '/leave');
    } finally {
      state({ active: undefined, mini: false });
    }
  };
  if (query.error || !data || !r || !me)
    return (
      <View style={styles.full}>
        <Aurora tint="room" />
        <SafeAreaView style={[s.base, s.center]}>
          {query.isLoading || (!query.error && !data) ? (
            <View style={styles.loading} accessibilityLabel="Opening room" accessibilityRole="progressbar">
              <Skeleton width={96} height={96} round={48} />
              <Skeleton width={180} height={18} />
              <Skeleton width={120} height={12} />
              <View style={styles.seats}>
                {Array.from({ length: 8 }, (_, i) => (
                  <Skeleton key={i} width={56} height={56} round={28} />
                ))}
              </View>
            </View>
          ) : (
            <>
              <Text style={[s.heading, styles.center]}>Can’t open this room</Text>
              <Text style={[s.muted, styles.center]}>
                {query.error ? explain(query.error) : 'This conversation is unavailable.'}
              </Text>
              <Btn quiet icon="refresh-cw" label="Try again" on={() => query.refetch()} />
            </>
          )}
          <Btn quiet icon="log-out" label="Leave" on={close} />
        </SafeAreaView>
      </View>
    );
  const live = r.kind === 'room',
    call = r.kind === 'call';
  return (
    <View style={mini ? styles.mini : styles.full} pointerEvents="box-none">
      {mini && (
        <MiniBar
          name={call ? r.members.find(p => p.user_id !== user.id)?.user.name || 'Call' : r.name || 'Conversation'}
          cover={r.cover}
          roomId={r.id}
          live={live}
          leave={close}
        />
      )}
      <View style={mini ? styles.hidden : styles.full}>
        {live ? (
          <LiveRoom data={data} user={user} me={me} mini={mini} />
        ) : call ? (
          <CallView data={data} user={user} mini={mini} />
        ) : (
          <ChatView data={data} user={user} me={me} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  full: { ...StyleSheet.absoluteFill, backgroundColor: palette.night },
  mini: { position: 'absolute', left: 14, right: 14, bottom: 104 },
  hidden: { display: 'none' },
  center: { textAlign: 'center' },
  loading: { alignItems: 'center', gap: 14 },
  seats: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, width: 280, justifyContent: 'center', marginTop: 20 },
});
