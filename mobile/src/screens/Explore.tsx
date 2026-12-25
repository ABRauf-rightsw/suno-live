import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, notify, Person, run, useData } from '../core';
import { Icon } from '../Art';
import { Country } from '../Country';
import { Rise, Ripple, Sheet, useBack } from '../fx';
import { useIsFocused } from '@react-navigation/native';
import { create, useTerm } from '../rooms';
import {
  s,
  Avatar,
  Badge,
  Btn,
  Empty,
  Field,
  Grid,
  Header,
  IconBtn,
  Loading,
  Page,
  Pager,
  Problem,
  Row,
  Section,
  TierBadge,
} from '../ui';
import { coverFor, display, flag, glow, gradient, palette, radius } from '../theme';

type Link = { kind: string; peer_id: number; user_id: number };

function PersonCard({
  u,
  me,
  links,
  index,
  picked,
  more,
}: {
  u: Person;
  me: Person;
  links: Link[];
  index: number;
  picked: boolean;
  more: (u: Person) => void;
}) {
  const following = links.some(l => l.user_id === me.id && l.peer_id === u.id && l.kind === 'follow');
  return (
    <Rise index={index}>
      <View style={[styles.card, picked && styles.picked]}>
        <View style={[styles.band, { backgroundImage: coverFor(u.id) }]} />
        <View style={styles.cardBody}>
          <View style={styles.head}>
            <View style={styles.face}>
              <Avatar person={u} size={64} />
            </View>
            <View style={styles.actions}>
              <IconBtn
                icon="phone"
                label={'Call ' + u.name}
                tone="live"
                size={40}
                on={() => create({ kind: 'call', peers: [u.id] })}
              />
              <IconBtn icon="ellipsis" label={'More for ' + u.name} size={40} on={() => more(u)} />
            </View>
          </View>
          <View style={s.inline}>
            <Text style={styles.name} numberOfLines={1}>
              {u.name}
            </Text>
            {u.verified && <Icon name="badge-check" size={16} color={palette.cyan} stroke={2.3} />}
            <TierBadge tier={u.tier} />
            {!!u.is_host && <Badge label="HOST" tone="live" />}
          </View>
          <Text style={s.small} numberOfLines={1}>
            {'@' + u.username + '  ·  ' + flag(u.country) + ' ' + u.country + '  ·  ID ' + u.suno_id}
          </Text>
          {!!u.bio && (
            <Text style={s.muted} numberOfLines={2}>
              {u.bio}
            </Text>
          )}
          <View style={s.row}>
            <Btn
              size="sm"
              icon="message-circle"
              label="Message"
              on={() => create({ kind: 'direct', peers: [u.id] })}
            />
            <Btn
              size="sm"
              quiet={following}
              tone={following ? undefined : 'light'}
              icon={following ? 'user-check' : 'user-plus'}
              label={following ? 'Following' : 'Follow'}
              on={() =>
                following ? api.delete('users/' + u.id + '/follow') : api.put('users/' + u.id + '/follow')
              }
            />
          </View>
        </View>
      </View>
    </Rise>
  );
}

export function Explore({ user }: { user: Person }) {
  const [q, search] = useState(''),
    [name, set] = useState(''),
    [ids, select] = useState<number[]>([]),
    [region, filterCountry] = useState(''),
    [page, go] = useState(1),
    [scrollKey, resetScroll] = useState(0),
    [menu, show] = useState<Person>();
  const term = useTerm(q);
  const friends = useData<(Person & { online: boolean })[]>('friends');
  const users = useData<{ data: Person[]; meta?: { last_page: number } }>(
    'users?country=' + region + '&page=' + page + '&q=' + encodeURIComponent(term),
  );
  const links = useData<Link[]>('relationships');
  const all = links.data || [];
  const mine = (peer: number, kind: string) =>
    all.some(l => l.user_id === user.id && l.peer_id === peer && l.kind === kind);
  const incoming = (peer: number) => all.some(l => l.user_id === peer && l.kind === 'friend');
  const people = users.data?.data || [];
  const focused = useIsFocused();
  // Back clears the group selection and search before leaving the tab.
  useBack(focused && (ids.length > 0 || !!q || !!region || page > 1), () => {
    if (ids.length) return select([]);
    search('');
    filterCountry('');
    go(1);
  });
  return (
    <>
      <Page key={scrollKey} refresh={users.refetch}>
        <Header kicker="DISCOVER" title="Meet new voices" subtitle="Find people, follow friends and start group chats." />
        <Field
          icon="search"
          placeholder="Name, username or Suno ID"
          maxLength={60}
          value={q}
          onChangeText={v => {
            search(v);
            go(1);
          }}
        />
        <Country
          all
          value={region}
          select={v => {
            filterCountry(v);
            go(1);
          }}
        />
        {!!friends.data?.length && (
          <Section title="Friends" icon="heart">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.friends}>
              {friends.data.map((f, i) => (
                <Rise key={f.id} index={i} from="fade">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={'Message ' + f.name + (f.online ? ', online' : '')}
                    onPress={() => run(() => create({ kind: 'direct', peers: [f.id] }))}
                    style={styles.friend}
                  >
                    <View style={styles.friendFace}>
                      {f.online && <Ripple size={64} color={palette.mint} rings={1} speed={2200} />}
                      <Avatar person={f} size={56} badge={false} />
                      {f.online && <View style={styles.onlineDot} />}
                    </View>
                    <Text style={styles.friendName} numberOfLines={1}>
                      {f.name.split(' ')[0]}
                    </Text>
                  </Pressable>
                </Rise>
              ))}
            </ScrollView>
          </Section>
        )}
        <Section title="People" icon="users">
          {users.isLoading ? (
            <Loading rows={3} />
          ) : users.error ? (
            <Problem error={users.error} retry={users.refetch} />
          ) : !people.length ? (
            <Empty icon="search" title="No members found" body="Try another name, ID or country." />
          ) : (
            <Grid min={300} max={3}>
              {people.map((u, i) => (
                <PersonCard
                  key={u.id}
                  u={u}
                  me={user}
                  links={all}
                  index={i}
                  picked={ids.includes(u.id)}
                  more={show}
                />
              ))}
            </Grid>
          )}
        </Section>
        <Pager
          go={next => {
            go(next);
            resetScroll(k => k + 1);
          }}
          page={page}
          last={users.data?.meta?.last_page}
        />
      </Page>
      {ids.length > 0 && (
        <Rise from="up" style={styles.groupBar}>
          <View style={styles.groupInner}>
            <View style={s.between}>
              <Text style={s.label}>{ids.length + ' selected for a group'}</Text>
              <Pressable accessibilityRole="button" onPress={() => select([])} hitSlop={8}>
                <Text style={styles.clear}>Clear</Text>
              </Pressable>
            </View>
            <Field icon="users" placeholder="Group name" value={name} onChangeText={set} />
            <Btn
              icon="sparkles"
              label={'Create group · ' + ids.length}
              on={async () => {
                await create({ kind: 'group', name, peers: ids });
                select([]);
                set('');
              }}
            />
          </View>
        </Rise>
      )}
      <Sheet open={!!menu} close={() => show(undefined)} title={menu?.name}>
        {menu && (
          <View style={s.stack}>
            <Row
              icon={ids.includes(menu.id) ? 'check' : 'users'}
              title={ids.includes(menu.id) ? 'Remove from group' : 'Add to new group'}
              on={() => {
                select(ids.includes(menu.id) ? ids.filter(i => i !== menu.id) : [...ids, menu.id]);
                show(undefined);
              }}
            />
            <Row
              icon="heart"
              tone={palette.rose}
              title={
                mine(menu.id, 'friend')
                  ? incoming(menu.id)
                    ? 'Unfriend'
                    : 'Cancel friend request'
                  : incoming(menu.id)
                  ? 'Accept friend request'
                  : 'Add friend'
              }
              on={async () => {
                const path = 'users/' + menu.id + '/friend';
                await (mine(menu.id, 'friend') ? api.delete(path) : api.put(path));
                show(undefined);
              }}
            />
            <Row
              icon="ban"
              tone={palette.amber}
              title="Block"
              subtitle="They won’t be able to message or call you"
              on={async () => {
                await api.put('users/' + menu.id + '/block');
                notify(menu.name + ' blocked', 'success');
                show(undefined);
              }}
            />
            <Row
              icon="flag"
              danger
              title="Report"
              on={() => {
                const target = menu;
                show(undefined);
                Alert.alert(
                  'Report ' + target.name,
                  'Choose a reason',
                  ['Harassment', 'Spam', 'Impersonation']
                    .map(reason => ({
                      text: reason,
                      onPress: () => {
                        run(async () => {
                          await api.post('reports', { peer_id: target.id, reason });
                          notify('Report sent. Thank you.', 'success');
                        });
                      },
                    }))
                    .concat([{ text: 'Cancel', onPress: () => undefined }]),
                  { cancelable: true },
                );
              }}
            />
          </View>
        )}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: 'rgba(26,12,50,0.72)',
    borderWidth: 1,
    borderColor: palette.line,
    boxShadow: '0px 14px 28px rgba(0,0,0,0.35)',
  },
  picked: { borderColor: palette.iris, boxShadow: glow(palette.violet, 0.5, 20) },
  band: { height: 58, opacity: 0.85 },
  cardBody: { paddingHorizontal: 14, paddingBottom: 14, gap: 7 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: -34 },
  face: { borderRadius: 99, borderWidth: 3, borderColor: '#160F3A' },
  actions: { flexDirection: 'row', gap: 8 },
  name: { color: palette.ink, fontSize: 17, flexShrink: 1, ...display('bold') },
  friends: { gap: 14, paddingVertical: 4, paddingHorizontal: 2 },
  friend: { width: 70, alignItems: 'center', gap: 6 },
  friendFace: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  onlineDot: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: palette.mint,
    borderWidth: 2.5,
    borderColor: palette.night,
  },
  friendName: { color: palette.text, fontSize: 12, ...display('semi') },
  groupBar: { position: 'absolute', left: 14, right: 14, bottom: 104 },
  groupInner: {
    gap: 10,
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(22,16,57,0.97)',
    backgroundImage: gradient.glass,
    borderWidth: 1,
    borderColor: palette.lineHi,
    boxShadow: '0px 18px 40px rgba(0,0,0,0.55)',
  },
  clear: { color: palette.rose, ...display('semi') },
});
