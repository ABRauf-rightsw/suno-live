import React, { useState } from 'react';
import { View, Text, Alert, PermissionsAndroid, Platform, StyleSheet } from 'react-native';
import { getApps } from '@react-native-firebase/app';
import { getMessaging, getToken } from '@react-native-firebase/messaging';
import { api, notify, Person, session, useData } from './core';
import { Glyph, Icon } from './Art';
import { Float, Rise, Sheen, useCountUp } from './fx';
import {
  s,
  Btn,
  Field,
  Card,
  Row,
  Section,
  Rail,
  Avatar,
  Empty,
  Loading,
  IconBtn,
  Divider,
} from './ui';
import { compact, display, glow, gradient, hexAlpha, palette, radius, type } from './theme';

type Leader = { name: string; score: number };
type Happening = { name: string; id: number; description: string; starts_at: string };

const when = (v: string) => {
  const d = new Date(v.includes('T') ? v : v.replace(' ', 'T') + 'Z');
  return isNaN(d.getTime())
    ? v
    : d.toLocaleString(undefined, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
};
export const ago = (v: string) => {
  const t = Date.parse(v.includes('T') ? v : v.replace(' ', 'T') + 'Z');
  if (isNaN(t)) return v;
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return 'now';
  if (m < 60) return m + 'm';
  if (m < 1440) return Math.round(m / 60) + 'h';
  return Math.round(m / 1440) + 'd';
};

const pseudo = (name: string, i: number): Person => ({
  id: -1 - i,
  name,
  username: '',
  country: '',
  suno_id: Array.from(name).reduce((a, c) => a + c.charCodeAt(0), i),
  verified: true,
  show_gender: false,
});

const medals = [
  { fill: gradient.gold, color: palette.amber, height: 92, size: 66 },
  { fill: 'linear-gradient(135deg, #F4F6FF 0%, #A7B0D8 100%)', color: '#C9D0F0', height: 70, size: 54 },
  { fill: 'linear-gradient(135deg, #FFC9A0 0%, #C66A2E 100%)', color: '#E59A63', height: 56, size: 50 },
];

function Score({ value }: { value: number }) {
  const shown = useCountUp(value);
  return <Text style={styles.score}>{compact(shown)}</Text>;
}

/** Top three on a podium, the rest as ranked rows. */
export function Leaderboard({ leaders, full = false }: { leaders: Leader[]; full?: boolean }) {
  const top = leaders.slice(0, 3);
  const order = [1, 0, 2].filter(i => top[i]);
  return (
    <View style={s.stack}>
      <Card variant="hero" style={styles.podiumCard} sheen>
        <Text style={s.kicker}>THIS MONTH · TOP RECEIVERS</Text>
        <View style={styles.podium}>
          {order.map(i => {
            const m = medals[i];
            return (
              <Rise key={i} index={i} style={styles.place}>
                {i === 0 && (
                  <Float>
                    <Icon name="crown" size={26} color={palette.amber} fill={hexAlpha(palette.amber, 0.35)} stroke={2.2} />
                  </Float>
                )}
                <View style={[styles.medalRing, { backgroundImage: m.fill, boxShadow: glow(m.color, 0.6, 18) }]}>
                  <Avatar person={pseudo(top[i].name, i)} size={m.size} frame={false} />
                </View>
                <Text style={styles.placeName} numberOfLines={1}>
                  {top[i].name}
                </Text>
                <View style={s.inline}>
                  <Icon name="gem" size={12} color={palette.cyan} />
                  <Score value={top[i].score} />
                </View>
                <View style={[styles.step, { height: m.height, backgroundImage: m.fill }]}>
                  <Text style={styles.stepText}>{i + 1}</Text>
                </View>
              </Rise>
            );
          })}
        </View>
      </Card>
      {(full ? leaders.slice(3) : leaders.slice(3, 6)).map((l, i) => (
        <Rise key={l.name + i} index={i}>
          <Row
            title={l.name}
            lead={
              <View style={s.inline}>
                <Text style={styles.rank}>{i + 4}</Text>
                <Avatar person={pseudo(l.name, i + 3)} size={38} frame={false} />
              </View>
            }
            right={
              <View style={s.inline}>
                <Icon name="gem" size={14} color={palette.cyan} />
                <Text style={styles.rowScore}>{compact(l.score)}</Text>
              </View>
            }
          />
        </Rise>
      ))}
    </View>
  );
}

export function Highlights({ openRanks }: { openRanks?: () => void }) {
  const events = useData<Happening[]>('events');
  const leaders = useData<Leader[]>('rankings');
  return (
    <>
      {!!events.data?.length && (
        <Section title="Happening soon" icon="calendar-days">
          <Rail>
            {events.data.map((e, i) => (
              <Rise key={e.id} index={i} from="fade">
                <View style={[styles.event, { backgroundImage: [gradient.hero, gradient.sunset, gradient.svip][i % 3] }]}>
                  <Sheen duration={4800} />
                  <View style={styles.eventDate}>
                    <Icon name="calendar-days" size={13} color="white" />
                    <Text style={styles.eventWhen}>{when(e.starts_at)}</Text>
                  </View>
                  <Text style={s.heading} numberOfLines={2}>
                    {e.name}
                  </Text>
                  <Text style={[s.small, styles.eventBody]} numberOfLines={2}>
                    {e.description}
                  </Text>
                  <Btn
                    tone="light"
                    size="sm"
                    icon="party-popper"
                    label="I’m in"
                    on={async () => {
                      await api.post('events/' + e.id);
                      notify('You’re on the list for ' + e.name, 'success');
                    }}
                  />
                </View>
              </Rise>
            ))}
          </Rail>
        </Section>
      )}
      {!!leaders.data?.length && (
        <Section title="Leaderboard" icon="trophy" action="See all" on={openRanks}>
          <Leaderboard leaders={leaders.data} />
        </Section>
      )}
    </>
  );
}

export function Rankings() {
  const leaders = useData<Leader[]>('rankings');
  if (leaders.isLoading) return <Loading rows={4} />;
  if (!leaders.data?.length)
    return (
      <Empty
        icon="trophy"
        title="The board is wide open"
        body="Send and receive gifts this month to climb the leaderboard."
      />
    );
  return <Leaderboard leaders={leaders.data} full />;
}

type Notice = { id: number; topic: string; created_at: string; read_at?: string };
function noticeIcon(topic: string): [Glyph, string] {
  const t = topic.toLowerCase();
  if (t.includes('gift')) return ['gift', palette.rose];
  if (t.includes('follow') || t.includes('friend')) return ['user-plus', palette.cyan];
  if (t.includes('voice') || t.includes('room')) return ['mic', palette.mint];
  if (t.includes('wallet') || t.includes('coin') || t.includes('withdraw') || t.includes('recharge'))
    return ['wallet', palette.amber];
  if (t.includes('call')) return ['phone', palette.mint];
  if (t.includes('agency') || t.includes('host')) return ['building-2', palette.iris];
  return ['bell', palette.iris];
}

export function useNotices() {
  return useData<{ data: Notice[] }>('notifications');
}

/** Unread notifications summary for the inbox. */
export function Notices({ all = false }: { all?: boolean }) {
  const notices = useNotices();
  const list = notices.data?.data || [];
  const shown = all ? list : list.filter(n => !n.read_at).slice(0, 3);
  if (!shown.length)
    return all ? (
      notices.isLoading ? (
        <Loading rows={3} />
      ) : (
        <Empty icon="bell" title="All caught up" body="New gifts, follows and room activity will show up here." />
      )
    ) : null;
  return (
    <Section
      title={all ? 'Notifications' : 'New for you'}
      icon="bell"
      action={list.some(n => !n.read_at) ? 'Mark all read' : undefined}
      on={async () => {
        await api.post('notifications/read');
        notify('Notifications cleared', 'success');
      }}
    >
      {shown.map((n, i) => {
        const [glyph, tone] = noticeIcon(n.topic);
        return (
          <Rise key={n.id} index={i}>
            <Row
              icon={glyph}
              tone={tone}
              title={n.topic}
              subtitle={ago(n.created_at) + ' ago'}
              right={!n.read_at ? <View style={styles.unread} /> : undefined}
            />
          </Rise>
        );
      })}
    </Section>
  );
}

export function Security() {
  const [code, set] = useState(''),
    [password, pass] = useState('');
  const sessions =
    useData<{ id: number; name: string; last_used_at: string }[]>('auth/sessions');
  return (
    <View style={s.stack}>
      <Section title="Notifications" icon="bell">
        {getApps().length ? (
          <Row
            icon="bell"
            title="Enable push notifications"
            subtitle="Calls, gifts and messages when the app is closed"
            on={async () => {
              if (
                Platform.OS === 'android' &&
                Platform.Version >= 33 &&
                (await PermissionsAndroid.request(
                  PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
                )) !== 'granted'
              )
                throw Error('Notifications permission denied');
              const token = await getToken(getMessaging());
              await api.post('devices', { token });
              notify('Push notifications enabled', 'success');
            }}
          />
        ) : (
          <Row icon="bell-off" title="Push unavailable" subtitle="This build has no push service configured." />
        )}
      </Section>
      <Section title="Invited by a friend?" icon="user-plus">
        <Card>
          <Field
            icon="at-sign"
            placeholder="Inviter’s Suno ID"
            keyboardType="number-pad"
            value={code}
            onChangeText={set}
          />
          <Btn
            quiet
            icon="check"
            label="Link inviter"
            on={async () => {
              await api.post('referrals', { suno_id: code });
              notify('Inviter linked', 'success');
            }}
          />
        </Card>
      </Section>
      <Section title="Signed-in devices" icon="smartphone">
        {sessions.data?.map((d, i) => (
          <Rise key={d.id} index={i}>
            <Row
              icon="smartphone"
              title={d.name + ' · #' + d.id}
              subtitle={'Last active ' + (d.last_used_at ? ago(d.last_used_at) + ' ago' : 'never')}
              right={
                <IconBtn
                  icon="log-out"
                  label={'Sign out ' + d.name}
                  size={38}
                  on={async () => {
                    await api.delete('auth/sessions/' + d.id);
                    notify('Device signed out', 'success');
                  }}
                />
              }
            />
          </Rise>
        ))}
      </Section>
      <Divider />
      <Section title="Delete account" icon="trash-2">
        <Card style={styles.danger}>
          <Text style={s.muted}>
            Your account is disabled right away and deletion is queued for review.
          </Text>
          <Field
            placeholder="Confirm with your password"
            value={password}
            onChangeText={pass}
            secureTextEntry
          />
          <Btn
            tone="danger"
            icon="trash-2"
            label="Request account deletion"
            on={() =>
              Alert.alert(
                'Disable your account?',
                'You will be signed out and deletion will be queued for review.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Request deletion',
                    style: 'destructive',
                    onPress: () => {
                      api
                        .delete('profile', { data: { password } })
                        .then(() => session(''))
                        .catch(() => notify('Could not submit request', 'error'));
                    },
                  },
                ],
              )
            }
          />
        </Card>
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  podiumCard: { paddingBottom: 0, gap: 14 },
  podium: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 10 },
  place: { flex: 1, alignItems: 'center', gap: 5, maxWidth: 130 },
  medalRing: { padding: 3, borderRadius: 999 },
  placeName: { color: 'white', fontSize: 13.5, ...display('bold'), maxWidth: '100%' },
  score: { color: 'white', fontSize: 13, ...type.number },
  step: {
    alignSelf: 'stretch',
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    alignItems: 'center',
    paddingTop: 8,
    marginTop: 4,
    opacity: 0.92,
  },
  stepText: { fontSize: 26, color: 'rgba(40,20,0,0.75)', ...display('black') },
  rank: { width: 22, textAlign: 'center', color: palette.soft, fontSize: 15, ...display('black') },
  rowScore: { color: palette.ink, fontSize: 15, ...type.number },
  event: {
    width: 250,
    minHeight: 190,
    borderRadius: radius.lg,
    padding: 16,
    gap: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    justifyContent: 'space-between',
  },
  eventDate: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  eventWhen: { color: 'white', fontSize: 11.5, ...display('semi') },
  eventBody: { color: 'rgba(255,255,255,0.85)' },
  unread: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundImage: gradient.brand,
    boxShadow: glow(palette.magenta, 0.8, 8),
  },
  danger: { borderColor: hexAlpha(palette.red, 0.35) },
});
