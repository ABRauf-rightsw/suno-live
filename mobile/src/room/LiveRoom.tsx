import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { create } from 'zustand';
import {
  Alert,
  FlatList,
  Image,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeOutLeft, SlideInLeft } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { api, Detail, Member, Person, run, state, useData, useSession } from '../core';
import { Icon } from '../Art';
import { BattleBar, Battle, GiftPanel } from '../economy';
import { Beat, Equalizer, Press, Rise, Sheen, Sheet, useBack } from '../fx';
import { useVoice } from '../Voice';
import {
  s,
  Avatar,
  Badge,
  Btn,
  Faces,
  IconBtn,
  Row,
  Section,
  TierBadge,
  avatarUri,
} from '../ui';
import { compact, coverFor, display, flag, glow, gradient, hexAlpha, palette, radius } from '../theme';
import { SeatGrid } from './Seats';
import { GiftShow, GiftInfo, Show } from './GiftShow';
import { Backdrop, confirmDelete, Message, MessageSearch, personOf, useHistory, VoiceChip } from './shared';

type Feed =
  | { kind: 'msg'; key: string; m: Message; at: number }
  | { kind: 'event'; key: string; text: string; icon: 'log-in' | 'gift'; tier?: string; at: number };

const time = (v: string) => Date.parse(v.includes('T') ? v : v.replace(' ', 'T') + 'Z');

/** Who is speaking right now. Kept outside React state so only seats re-render. */
const useTalk = create<{ ids: number[] }>(() => ({ ids: [] }));
function TalkingAvatar({ person, size }: { person: Person; size: number }) {
  const speaking = useTalk(t => t.ids.includes(person.suno_id));
  return <Avatar person={person} size={size} speaking={speaking} />;
}
function LiveSeats(props: Omit<React.ComponentProps<typeof SeatGrid>, 'talking'>) {
  const talking = useTalk(t => t.ids);
  return <SeatGrid {...props} talking={talking} />;
}

const Line = memo(function LineView({
  item,
  person,
  mine,
  remove,
}: {
  item: Feed;
  person?: Person;
  mine: boolean;
  remove?: () => void;
}) {
  if (item.kind === 'event')
    return (
      <Rise from="fade">
        <View style={[styles.event, item.icon === 'gift' && styles.giftEvent]}>
          <Icon name={item.icon === 'gift' ? 'gift' : 'sparkles'} size={13} color={item.icon === 'gift' ? palette.amber : palette.mint} />
          <Text style={styles.eventText} numberOfLines={2}>
            {item.text}
          </Text>
        </View>
      </Rise>
    );
  const tier = person?.tier;
  return (
    <Rise from="fade">
      <Press
        accessibilityRole="text"
        accessibilityLabel={(person?.name || 'Member') + ': ' + item.m.body}
        onLongPress={remove}
        scale={0.98}
        style={[styles.bubble, mine && styles.bubbleMine, !!tier && styles.bubbleTier]}
      >
        {person && <Avatar person={person} size={26} badge={false} frame={false} />}
        <View style={styles.bubbleBody}>
          <View style={s.inline}>
            <Text style={[styles.author, tier === 'VIP' && styles.vip, tier === 'SVIP' && styles.svip]} numberOfLines={1}>
              {person?.name || 'Member'}
            </Text>
            <TierBadge tier={tier} />
          </View>
          <Text style={styles.text}>{item.m.body}</Text>
        </View>
      </Press>
    </Rise>
  );
});

function Arrival({ person }: { person: Person }) {
  const tier = person.tier;
  return (
    <Animated.View
      entering={SlideInLeft.springify().damping(15)}
      exiting={FadeOutLeft.duration(300)}
      style={[
        styles.arrival,
        {
          backgroundImage: tier === 'SVIP' ? gradient.svip : tier === 'VIP' ? gradient.gold : gradient.brand,
          boxShadow: glow(tier === 'VIP' ? palette.amber : palette.magenta, 0.55, 18),
        },
      ]}
    >
      <Sheen duration={1600} />
      <Avatar person={person} size={30} badge={false} />
      <Text style={[styles.arrivalText, tier === 'VIP' && styles.arrivalDark]} numberOfLines={1}>
        {(tier ? tier + ' ' : '') + person.name + (tier ? ' has arrived!' : ' joined the room')}
      </Text>
      {!!tier && <Icon name="crown" size={16} color={tier === 'VIP' ? '#3B2200' : 'white'} stroke={2.4} />}
    </Animated.View>
  );
}

export function LiveRoom({ data, user, me, mini }: { data: Detail; user: Person; me: Member; mini: boolean }) {
  const r = data.room,
    id = r.id,
    path = 'rooms/' + id;
  const owner = r.owner_id === user.id,
    mod = owner || me.moderator;
  const speak = useCallback((ids: number[]) => {
    const prev = useTalk.getState().ids;
    if (prev.length !== ids.length || prev.some((v, i) => v !== ids[i])) useTalk.setState({ ids });
  }, []);
  useEffect(() => () => useTalk.setState({ ids: [] }), []);
  const voice = useVoice({ id, publish: !!me.seat && !me.muted, onTalking: speak });
  const insets = useSafeAreaInsets();
  const battle = useData<Battle>('battles/' + id);
  const giftEvent = useSession(a => (a.gift?.room === id ? a.gift : undefined));
  const catalog = useData<GiftInfo[]>('gifts');
  const [shows, setShows] = useState<Show[]>([]);
  const [events, addEvents] = useState<Feed[]>([]);
  const [arrival, setArrival] = useState<Person>();
  const queue = useRef<Person[]>([]);
  const seen = useRef<Set<number> | null>(null);
  const [body, set] = useState('');
  const [sheet, open] = useState<'gift' | 'people' | 'more' | 'search'>();
  const [focus, select] = useState<Member>();
  const history = useHistory(path, data);
  const act = useCallback(
    (action: string, payload: object = {}) => api.post(path + '/' + action, payload),
    [path],
  );

  useBack(!mini && !sheet && !focus, () => state({ mini: true }));

  // Gifts queue up and play one after another, full screen.
  const celebrate = useCallback((b: Omit<Show, 'key'>) => {
    setShows(q => [...q, { ...b, key: Date.now() + Math.random() }].slice(-6));
  }, []);
  const finished = useCallback(() => setShows(q => q.slice(1)), []);
  const giftsRef = useRef(catalog.data);
  giftsRef.current = catalog.data;
  useEffect(() => {
    if (!giftEvent || giftEvent.sender === user.id) return;
    const gift = giftsRef.current?.find(g => g.id === giftEvent.gift);
    const name = giftEvent.name || gift?.name || 'Gift';
    const count = giftEvent.count || 1;
    celebrate({ name, count, from: giftEvent.from, to: giftEvent.to, gift });
    addEvents(e =>
      [
        ...e,
        {
          kind: 'event' as const,
          key: 'gift-' + giftEvent.at,
          text: (giftEvent.from || 'Someone') + ' sent ' + count + ' × ' + name + (giftEvent.to ? ' to ' + giftEvent.to : ''),
          icon: 'gift' as const,
          at: giftEvent.at,
        },
      ].slice(-30),
    );
  }, [giftEvent, user.id, celebrate]);

  // Announce newcomers once the first member list has been seen.
  useEffect(() => {
    const ids = new Set(r.members.map(m => m.user_id));
    if (seen.current) {
      const fresh = r.members.filter(m => !seen.current!.has(m.user_id) && m.user_id !== user.id);
      if (fresh.length) {
        queue.current.push(...fresh.map(m => m.user));
        addEvents(e =>
          [
            ...e,
            ...fresh.map(m => ({
              kind: 'event' as const,
              key: 'join-' + m.user_id + '-' + Date.now(),
              text: m.user.name + ' joined',
              icon: 'log-in' as const,
              tier: m.user.tier,
              at: Date.now(),
            })),
          ].slice(-30),
        );
        setArrival(a => a || queue.current.shift());
      }
    }
    seen.current = ids;
  }, [r.members, user.id]);
  useEffect(() => {
    if (!arrival) return;
    const t = setTimeout(() => setArrival(queue.current.shift()), 2600);
    return () => clearTimeout(t);
  }, [arrival]);

  const feed = useMemo<Feed[]>(
    () =>
      [
        ...history.all.map(m => ({ kind: 'msg' as const, key: 'm' + m.id, m, at: time(m.created_at) })),
        ...events,
      ]
        .sort((a, b) => a.at - b.at)
        .reverse(),
    [history.all, events],
  );

  const leave = async () => {
    const go = async () => {
      try {
        await act('leave');
      } finally {
        state({ active: undefined, mini: false });
      }
    };
    if (owner)
      Alert.alert('End this room?', 'You’re the host, so leaving closes the room for everyone.', [
        { text: 'Stay', style: 'cancel' },
        { text: 'End room', style: 'destructive', onPress: () => run(go) },
      ]);
    else await go();
  };

  const press = useCallback(
    (n: number, m?: Member) => {
      if (m && m.user_id !== user.id) return select(m);
      const locked = data.locks.includes(n);
      run(() => act(m ? 'stand' : locked ? 'unlock' : 'request', { seat: n }));
    },
    [data.locks, user.id, act],
  );
  const hold = useCallback(
    (n: number, m?: Member) => {
      if (m) return m.user_id !== user.id && select(m);
      if (mod) run(() => act(data.locks.includes(n) ? 'unlock' : 'lock', { seat: n }));
    },
    [data.locks, mod, user.id, act],
  );
  const freeSeat = Array.from({ length: r.seats }, (_, i) => i + 1).find(
    n => !r.members.some(m => m.seat === n) && !data.locks.includes(n),
  );
  const requests = r.members.filter(m => m.requested);
  const people = r.members.map(m => m.user);

  return (
    <View style={styles.root}>
      <Backdrop room={r} />
      <SafeAreaView style={s.base} edges={['top', 'left', 'right', 'bottom']}>
        <View style={styles.top}>
          {r.cover ? (
            <Image source={{ uri: avatarUri(r.cover) }} style={styles.thumb} />
          ) : (
            <View style={[styles.thumb, { backgroundImage: coverFor(r.id) }]}>
              <Icon name="audio-lines" size={20} color="white" />
            </View>
          )}
          <View style={s.grow}>
            <Text style={styles.title} numberOfLines={1}>
              {r.name}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              {'ID ' + r.id + '  ·  ' + flag(r.country) + ' ' + r.category}
            </Text>
          </View>
          <Press accessibilityRole="button" accessibilityLabel={'People · ' + r.members.length} onPress={() => open('people')} style={styles.crowd}>
            <Faces people={people} size={22} max={3} />
            <Text style={styles.crowdText}>{compact(r.members.length)}</Text>
          </Press>
          <IconBtn icon="minimize-2" label="Minimize" size={38} on={() => state({ mini: true })} />
          <IconBtn icon="power" label="Leave" tone="danger" size={38} on={leave} />
        </View>
        <View style={styles.strip}>
          <View style={styles.heat}>
            <Icon name="flame" size={13} color={palette.amber} fill={hexAlpha(palette.amber, 0.4)} />
            <Text style={styles.heatText}>{compact(r.members_count || r.members.length)}</Text>
          </View>
          <View style={styles.host}>
            <Avatar person={r.owner} size={20} frame={false} badge={false} />
            <Text style={styles.hostText} numberOfLines={1}>
              {r.owner.name}
            </Text>
            <Badge label="HOST" tone="gold" icon="crown" />
          </View>
          {(data.pinned || r.announcement) && (
            <View style={styles.notice}>
              <Icon name="megaphone" size={13} color={palette.iris} />
              <Text style={styles.noticeText} numberOfLines={1}>
                {data.pinned || r.announcement}
              </Text>
            </View>
          )}
        </View>
        <View style={styles.pad}>
          <VoiceChip voice={voice} />
          <BattleBar room={r} data={battle.data} />
        </View>
        <View style={styles.stage}>
          <LiveSeats
            count={r.seats}
            members={r.members}
            locks={data.locks}
            me={me}
            ownerId={r.owner_id}
            mod={mod}
            press={press}
            hold={hold}
          />
        </View>
        <View style={styles.chat}>
          <View style={styles.chatHead}>
            <Icon name="message-circle" size={14} color={palette.soft} />
            <Text style={styles.chatLabel}>{r.chat ? 'Live chat' : 'Chat paused by host'}</Text>
            <IconBtn icon="search" label="Search messages" size={32} on={() => open('search')} />
          </View>
          {arrival && (
            <View style={styles.arrivalSlot} pointerEvents="none">
              <Arrival key={arrival.id} person={arrival} />
            </View>
          )}
          <FlatList
            inverted
            data={feed}
            keyExtractor={f => f.key}
            style={styles.feed}
            contentContainerStyle={styles.feedInner}
            showsVerticalScrollIndicator={false}
            initialNumToRender={14}
            windowSize={7}
            removeClippedSubviews
            renderItem={({ item }) => (
              <Line
                item={item}
                person={item.kind === 'msg' ? personOf(r, item.m.user_id) : undefined}
                mine={item.kind === 'msg' && item.m.user_id === user.id}
                remove={
                  item.kind === 'msg' && (item.m.user_id === user.id || mod)
                    ? () => confirmDelete(id, item.m, history.drop)
                    : undefined
                }
              />
            )}
            ListEmptyComponent={
              <View style={styles.welcome}>
                <Text style={styles.welcomeText}>{'Welcome to ' + r.name + '! Say hi 👋'}</Text>
              </View>
            }
            ListFooterComponent={
              history.canLoad ? <Btn quiet size="sm" label="Earlier messages" on={history.earlier} /> : undefined
            }
          />
        </View>
        <KeyboardStickyView offset={{ closed: 0, opened: insets.bottom }} style={styles.dock}>
          <View style={styles.input}>
            <TextInput
              value={body}
              onChangeText={set}
              editable={!!r.chat && !me.muted}
              placeholder={!r.chat ? 'Chat is paused' : me.muted ? 'You’re muted in this room' : 'Say something…'}
              placeholderTextColor={palette.faint}
              style={styles.inputText}
              maxLength={500}
              returnKeyType="send"
              onSubmitEditing={() =>
                body.trim() &&
                run(async () => {
                  await act('message', { body });
                  set('');
                })
              }
            />
            {!!body.trim() && (
              <IconBtn
                icon="send"
                label="Send"
                tone="brand"
                size={36}
                on={async () => {
                  await act('message', { body });
                  set('');
                }}
              />
            )}
          </View>
          {voice.canPublish ? (
            <IconBtn
              icon={voice.muted ? 'mic-off' : 'mic'}
              label={voice.muted ? 'Unmute microphone' : 'Mute microphone'}
              tone={voice.muted ? 'glass' : 'live'}
              active={!voice.muted}
              size={46}
              on={voice.toggleMute}
            />
          ) : (
            !me.seat &&
            freeSeat && (
              <IconBtn
                icon="hand"
                label={me.requested ? 'Seat requested' : 'Request a seat'}
                active={!!me.requested}
                size={46}
                on={() => act('request', { seat: freeSeat })}
              />
            )
          )}
          <IconBtn
            icon={voice.speaker ? 'volume-2' : 'volume-x'}
            label={voice.speaker ? 'Use earpiece' : 'Use speaker'}
            size={46}
            on={voice.toggleSpeaker}
          />
          <Beat duration={2200}>
            <IconBtn icon="gift" label="Send a gift" tone="gold" size={50} on={() => open('gift')} />
          </Beat>
          <IconBtn icon="ellipsis" label="Room menu" size={46} on={() => open('more')} />
        </KeyboardStickyView>
      </SafeAreaView>
      {!!shows[0] && <GiftShow key={shows[0].key} show={shows[0]} done={finished} />}

      <Sheet open={sheet === 'gift'} close={() => open(undefined)} title="Send a gift" tall>
        <GiftPanel
          room={r}
          user={user}
          battle={battle.data}
          sent={(gift, count, to) => {
            open(undefined);
            celebrate({ name: gift.name, count, from: 'You', to: to.name, gift: gift as GiftInfo });
            addEvents(e =>
              [
                ...e,
                {
                  kind: 'event' as const,
                  key: 'gift-' + Date.now(),
                  text: 'You sent ' + count + ' × ' + gift.name + ' to ' + to.name,
                  icon: 'gift' as const,
                  at: Date.now(),
                },
              ].slice(-30),
            );
          }}
        />
      </Sheet>
      <Sheet open={sheet === 'search'} close={() => open(undefined)} title="Search messages" tall>
        <MessageSearch key={r.id} room={r} />
      </Sheet>
      <Sheet open={sheet === 'people'} close={() => open(undefined)} title={'In the room · ' + r.members.length} tall>
        <FlatList
          data={r.members}
          keyExtractor={m => String(m.user_id)}
          ListHeaderComponent={
            mod && requests.length ? (
              <Section title={'Mic requests · ' + requests.length} icon="hand">
                {requests.map(m => (
                  <Row
                    key={m.user_id}
                    lead={<Avatar person={m.user} size={40} badge={false} />}
                    title={m.user.name}
                    subtitle={'Wants seat ' + m.requested}
                    right={
                      <View style={s.inline}>
                        <IconBtn icon="check" label={'Approve ' + m.user.name} tone="live" size={36} on={() => act('approve', { user_id: m.user_id, seat: m.requested })} />
                        <IconBtn icon="x" label={'Reject ' + m.user.name} size={36} on={() => act('reject', { user_id: m.user_id, seat: m.requested })} />
                      </View>
                    }
                  />
                ))}
              </Section>
            ) : (
              <Text style={[s.small, styles.tip]}>
                {mod ? 'Tip: hold an open seat to lock or unlock it.' : 'Tap a seat to ask for the mic.'}
              </Text>
            )
          }
          contentContainerStyle={styles.people}
          renderItem={({ item: m }) => (
            <Row
              lead={<TalkingAvatar person={m.user} size={42} />}
              title={m.user.name}
              subtitle={[
                m.user_id === r.owner_id ? 'Host' : m.moderator ? 'Admin' : '',
                m.seat ? 'Mic ' + m.seat : '',
                m.muted ? 'Muted' : '',
              ]
                .filter(Boolean)
                .join(' · ') || '@' + m.user.username}
              right={<TierBadge tier={m.user.tier} />}
              on={m.user_id !== user.id ? () => select(m) : undefined}
            />
          )}
        />
      </Sheet>
      <Sheet open={sheet === 'more'} close={() => open(undefined)} title="Room">
        <View style={s.stack}>
          <Row
            icon="share-2"
            title="Invite friends"
            on={() =>
              Share.share({
                message: 'Join ' + r.name + ' on Suno Live. Search for ' + r.name + ' (ID ' + r.id + ') in ' + r.country + '.',
              })
            }
          />
          <Row icon="search" title="Search messages" on={() => open('search')} />
          <Row icon="users" title="People & requests" on={() => open('people')} />
          {mod && (
            <Row
              icon={r.chat ? 'bell-off' : 'message-circle'}
              tone={palette.amber}
              title={r.chat ? 'Pause chat' : 'Resume chat'}
              on={async () => {
                await act('chat');
                open(undefined);
              }}
            />
          )}
          <Row icon="refresh-cw" tone={palette.mint} title="Reconnect voice" subtitle={voice.message} on={() => { voice.retry(); open(undefined); }} />
          <Row icon="power" danger title={owner ? 'End room' : 'Leave room'} on={leave} />
        </View>
      </Sheet>
      <Sheet open={!!focus} close={() => select(undefined)}>
        {focus && (
          <View style={s.stack}>
            <View style={styles.focus}>
              <TalkingAvatar person={focus.user} size={84} />
              <View style={s.inline}>
                <Text style={s.title} numberOfLines={1}>
                  {focus.user.name}
                </Text>
                <TierBadge tier={focus.user.tier} />
              </View>
              <Text style={s.small}>
                {'@' + focus.user.username + '  ·  ' + flag(focus.user.country) + '  ·  ID ' + focus.user.suno_id}
              </Text>
              <View style={s.row}>
                {focus.user_id === r.owner_id && <Badge label="HOST" tone="gold" icon="crown" />}
                {focus.moderator && <Badge label="ADMIN" tone="brand" icon="shield" />}
                {!!focus.seat && <Badge label={'MIC ' + focus.seat} tone="live" icon="mic" />}
                {focus.muted && <Badge label="MUTED" tone="danger" icon="mic-off" />}
              </View>
            </View>
            <View style={s.row}>
              <Btn tone="gold" icon="gift" label="Send gift" on={() => { select(undefined); open('gift'); }} />
              <Btn quiet icon="user-plus" label="Follow" on={() => api.put('users/' + focus.user_id + '/follow')} />
            </View>
            {mod && focus.user_id !== r.owner_id && (
              <Section title="Moderation" icon="shield">
                <View style={s.row}>
                  {[
                    ...(focus.requested ? [['approve', 'Approve mic'], ['reject', 'Reject']] : []),
                    ...(focus.seat ? [['remove', 'Remove from mic']] : []),
                    [focus.muted ? 'unmute' : 'mute', focus.muted ? 'Unmute' : 'Mute'],
                    ['kick', 'Kick'],
                    ['ban', 'Ban'],
                    ...(owner ? [['moderator', focus.moderator ? 'Remove admin' : 'Make admin']] : []),
                  ].map(([a, label]) => (
                    <Btn
                      key={a}
                      size="sm"
                      quiet={a !== 'ban' && a !== 'kick'}
                      tone={a === 'ban' || a === 'kick' ? 'danger' : undefined}
                      label={label}
                      on={async () => {
                        await act(a, { user_id: focus.user_id, ...(focus.requested ? { seat: focus.requested } : {}) });
                        select(undefined);
                      }}
                    />
                  ))}
                </View>
              </Section>
            )}
          </View>
        )}
      </Sheet>
    </View>
  );
}

/** Floating bar shown over the tabs while a room is minimized. */
export function MiniBar({ name, cover, roomId, live, leave }: { name: string; cover?: string; roomId: number; live: boolean; leave: () => void }) {
  return (
    <Rise from="up">
      <Press
        accessibilityRole="button"
        accessibilityLabel={'Return to ' + name}
        onPress={() => state({ mini: false })}
        scale={0.98}
        style={styles.mini}
      >
        <Sheen duration={3600} />
        {cover ? (
          <Image source={{ uri: avatarUri(cover) }} style={styles.miniThumb} />
        ) : (
          <View style={[styles.miniThumb, { backgroundImage: coverFor(roomId) }]}>
            <Icon name={live ? 'audio-lines' : 'phone'} size={18} color="white" />
          </View>
        )}
        <View style={s.grow}>
          <Text style={styles.miniName} numberOfLines={1}>
            {name}
          </Text>
          <View style={s.inline}>
            <Equalizer color={palette.mint} height={10} bars={4} />
            <Text style={styles.miniMeta}>{live ? 'Live room · tap to return' : 'Call in progress'}</Text>
          </View>
        </View>
        <IconBtn icon="power" label="Leave" tone="danger" size={38} on={leave} />
      </Press>
    </Rise>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.night },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 6 },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: palette.lineHi,
  },
  title: { color: 'white', fontSize: 16, ...display('bold') },
  meta: { color: palette.soft, fontSize: 11.5 },
  crowd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 38,
    paddingLeft: 4,
    paddingRight: 10,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderWidth: 1,
    borderColor: palette.line,
  },
  crowdText: { color: 'white', fontSize: 12, ...display('bold') },
  strip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 10 },
  heat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,194,77,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,194,77,0.35)',
  },
  heatText: { color: palette.gold, fontSize: 12, ...display('bold') },
  host: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 3,
    paddingRight: 6,
    paddingVertical: 3,
    borderRadius: 99,
    backgroundColor: 'rgba(0,0,0,0.3)',
    maxWidth: 170,
  },
  hostText: { color: 'white', fontSize: 12, flexShrink: 1, ...display('semi') },
  notice: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(154,77,255,0.16)',
  },
  noticeText: { color: palette.text, fontSize: 12, flex: 1 },
  pad: { paddingHorizontal: 12, paddingTop: 10, gap: 8 },
  stage: { paddingHorizontal: 8, paddingTop: 14, paddingBottom: 6 },
  chat: { flex: 1, minHeight: 120, paddingHorizontal: 12 },
  chatHead: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 },
  chatLabel: { flex: 1, color: palette.soft, fontSize: 12, ...display('semi') },
  feed: { flex: 1 },
  feedInner: { gap: 6, paddingVertical: 6 },
  arrivalSlot: { position: 'absolute', top: 40, left: 12, right: 12, zIndex: 5 },
  arrival: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    maxWidth: '92%',
    paddingLeft: 4,
    paddingRight: 12,
    paddingVertical: 4,
    borderRadius: 99,
    overflow: 'hidden',
  },
  arrivalText: { color: 'white', fontSize: 13, flexShrink: 1, ...display('bold') },
  arrivalDark: { color: '#3B2200' },
  bubble: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    alignSelf: 'flex-start',
    maxWidth: '88%',
    paddingVertical: 7,
    paddingLeft: 7,
    paddingRight: 12,
    borderRadius: 18,
    borderTopLeftRadius: 6,
    backgroundColor: 'rgba(10,6,30,0.55)',
    borderWidth: 1,
    borderColor: palette.line,
  },
  bubbleMine: { backgroundColor: 'rgba(154,77,255,0.32)', borderColor: 'rgba(169,139,255,0.4)' },
  bubbleTier: { borderColor: hexAlpha(palette.amber, 0.45) },
  bubbleBody: { flexShrink: 1, gap: 1 },
  author: { color: palette.iris, fontSize: 12, flexShrink: 1, ...display('bold') },
  vip: { color: palette.gold },
  svip: { color: palette.magenta },
  text: { color: 'white', fontSize: 14, lineHeight: 19 },
  event: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    maxWidth: '92%',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(61,245,181,0.10)',
  },
  giftEvent: { backgroundColor: 'rgba(255,194,77,0.14)' },
  eventText: { color: palette.text, fontSize: 12, flexShrink: 1, ...display('medium') },
  welcome: { paddingVertical: 10 },
  welcomeText: { color: palette.soft, fontSize: 13, ...display('medium') },
  dock: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10, paddingTop: 8, paddingBottom: 8 },
  input: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    paddingLeft: 14,
    paddingRight: 5,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: palette.line,
  },
  inputText: { flex: 1, color: 'white', fontSize: 14.5, paddingVertical: 0 },
  people: { gap: 8, paddingBottom: 20 },
  tip: { paddingBottom: 10 },
  focus: { alignItems: 'center', gap: 8, paddingTop: 4 },
  mini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    paddingRight: 10,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: 'rgba(28,18,72,0.97)',
    backgroundImage: 'linear-gradient(120deg, rgba(154,77,255,0.45) 0%, rgba(255,79,184,0.25) 100%)',
    borderWidth: 1,
    borderColor: palette.lineHi,
    boxShadow: '0px 16px 36px rgba(0,0,0,0.55)',
  },
  miniThumb: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  miniName: { color: 'white', fontSize: 14.5, ...display('bold') },
  miniMeta: { color: palette.soft, fontSize: 11.5 },
});
