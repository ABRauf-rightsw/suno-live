import React, { useState, useEffect } from 'react';
import { Text, View, Modal, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { s, Avatar, IconBtn, Row, Section } from './ui';
import { api, Room, useData, state, useSession } from './core';
import { Aurora, Beat, Float, Ripple, Rise } from './fx';
import { Icon } from './Art';
import { display, glow, palette, type } from './theme';

function elapsed(start: string, end?: string) {
  const time = (v: string) =>
    Date.parse(v.includes('T') ? v : v.replace(' ', 'T') + 'Z');
  const seconds = Math.max(
    0,
    Math.floor(((end ? time(end) : Date.now()) - time(start)) / 1000),
  );
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
export function Duration({ since, style }: { since: string; style?: object }) {
  const [label, set] = useState(() => elapsed(since));
  useEffect(() => {
    const timer = setInterval(() => set(elapsed(since)), 1000);
    return () => clearInterval(timer);
  }, [since]);
  return <Text style={[s.gold, style]}>{label}</Text>;
}

export function Incoming({ uid }: { uid: number }) {
  const active = useSession(x => x.active);
  const { data } = useData<{ data: Room[] }>('calls');
  const call = data?.data.find(
    r => !r.closed_at && !r.answered_at && r.owner_id !== uid,
  );
  if (!call) return null;
  const caller = call.members.find(p => p.user_id !== uid)?.user || call.owner;
  const decline = () => api.post('rooms/' + call.id + '/leave');
  return (
    <Modal
      visible
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => {
        decline().catch(() => undefined);
      }}
    >
      <View style={s.night}>
        <Aurora tint="live" dense />
        <SafeAreaView style={styles.wrap}>
          <Rise from="fade" style={styles.top}>
            <View style={styles.pill}>
              <Icon name="phone" size={14} color={palette.mint} />
              <Text style={styles.pillText}>INCOMING VOICE CALL</Text>
            </View>
          </Rise>
          <View style={styles.middle}>
            <View style={styles.ring}>
              <Ripple size={210} color={palette.mint} rings={3} speed={2200} />
              <Float duration={3000}>
                <Avatar person={caller} size={132} />
              </Float>
            </View>
            <Text style={[s.hero, styles.center]} numberOfLines={2}>
              {caller.name}
            </Text>
            <Text style={[s.muted, styles.center]}>
              {'@' + caller.username + ' is calling you…'}
            </Text>
          </View>
          {active ? (
            <Text style={[s.muted, styles.center]}>
              Another conversation is open. Decline and call back later.
            </Text>
          ) : null}
          <View style={styles.actions}>
            <View style={styles.action}>
              <IconBtn
                icon="phone-off"
                label="Decline"
                tone="danger"
                size={72}
                on={decline}
              />
              <Text style={s.label}>Decline</Text>
            </View>
            {!active && (
              <View style={styles.action}>
                <Beat duration={1100}>
                  <IconBtn
                    icon="phone"
                    label="Answer"
                    tone="live"
                    size={72}
                    on={async () => {
                      await api.post('rooms/' + call.id + '/join');
                      state({ active: call.id, mini: false });
                    }}
                  />
                </Beat>
                <Text style={s.label}>Answer</Text>
              </View>
            )}
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

export function History({ uid }: { uid: number }) {
  const { data } = useData<{ data: Room[] }>('calls');
  const list = data?.data.slice(0, 8) || [];
  if (!list.length) return null;
  return (
    <Section title="Recent calls" icon="phone">
      {list.map((r, i) => {
        const peer = r.members.find(p => p.user_id !== uid)?.user || r.owner;
        const missed = !r.answered_at && !!r.closed_at;
        return (
          <Rise key={r.id} index={i}>
            <Row
              lead={<Avatar person={peer} size={42} badge={false} />}
              title={peer.name}
              subtitle={
                (r.owner_id === uid ? 'Outgoing · ' : 'Incoming · ') +
                (r.answered_at
                  ? elapsed(r.answered_at, r.closed_at)
                  : r.closed_at
                  ? 'Missed'
                  : 'Ringing') +
                ' · ' +
                new Date(r.created_at).toLocaleDateString()
              }
              right={
                <Icon
                  name={r.owner_id === uid ? 'arrow-up-right' : 'arrow-down-to-line'}
                  size={18}
                  color={missed ? palette.red : palette.mint}
                />
              }
            />
          </Rise>
        );
      })}
    </Section>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'space-between', padding: 24 },
  top: { alignItems: 'center', paddingTop: 20 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    backgroundColor: 'rgba(61,245,181,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(61,245,181,0.4)',
    boxShadow: glow(palette.mint, 0.3, 16),
  },
  pillText: { ...type.caption, color: palette.mint },
  middle: { alignItems: 'center', gap: 14 },
  ring: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  center: { textAlign: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'space-around', paddingBottom: 26 },
  action: { alignItems: 'center', gap: 10 },
  label: { ...display('semi') },
});
