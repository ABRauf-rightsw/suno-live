import React, { memo, useRef, useState } from 'react';
import { FlatList, Image, StyleSheet, Text, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { pick, types } from '@react-native-documents/picker';
import { api, Detail, Member, Person, run, state, useSession } from '../core';
import { Icon } from '../Art';
import { Aurora, Equalizer, Press, Rise, Sheet, useBack } from '../fx';
import { s, Avatar, Btn, Field, IconBtn, Row, Section, TierBadge } from '../ui';
import { display, gradient, palette, radius } from '../theme';
import { confirmDelete, Message, MessageSearch, personOf, stamp, useHistory } from './shared';

const Bubble = memo(function BubbleView({
  m,
  author,
  mine,
  group,
  image,
  remove,
  pin,
}: {
  m: Message;
  author?: Person;
  mine: boolean;
  group: boolean;
  image?: { uri: string; headers: Record<string, string> };
  remove?: () => void;
  pin?: () => void;
}) {
  return (
    <Rise from="fade">
      <View style={[styles.line, mine && styles.lineMine]}>
        {!mine && group && author && <Avatar person={author} size={28} badge={false} frame={false} />}
        <Press
          accessibilityRole="text"
          accessibilityLabel={(mine ? 'You' : author?.name || 'Member') + ': ' + (m.body || 'image')}
          onLongPress={remove || pin}
          scale={0.98}
          style={[styles.bubble, mine ? styles.mine : styles.theirs]}
        >
          {!mine && group && (
            <View style={s.inline}>
              <Text style={styles.author} numberOfLines={1}>
                {author?.name || 'Member'}
              </Text>
              <TierBadge tier={author?.tier} />
            </View>
          )}
          {!!m.body && <Text style={styles.body}>{m.body}</Text>}
          {!!m.image && image && (
            <Image accessibilityLabel="Shared image" style={styles.image} source={{ ...image, cache: 'reload' }} />
          )}
          <Text style={[styles.time, mine && styles.timeMine]}>{stamp(m.created_at)}</Text>
        </Press>
      </View>
    </Rise>
  );
});

export function ChatView({ data, user, me }: { data: Detail; user: Person; me: Member }) {
  const token = useSession(x => x.token);
  const typing = useSession(a => a.typing === data.room.id);
  const r = data.room,
    id = r.id,
    path = 'rooms/' + id;
  const owner = r.owner_id === user.id,
    mod = owner || me.moderator,
    group = r.kind === 'group';
  const peer = r.members.find(p => p.user_id !== user.id)?.user;
  const [body, set] = useState('');
  const [sheet, open] = useState<'manage' | 'search'>();
  const [announcement, announce] = useState(''),
    [invite, enter] = useState('');
  const sent = useRef(0);
  const history = useHistory(path, data);
  const last = data.messages[data.messages.length - 1]?.id;
  const seen = !!last && r.members.some(m => m.user_id !== user.id && m.read_id >= last);
  const close = () => state({ active: undefined, mini: false });
  useBack(!sheet, close);
  const act = (action: string, payload: object = {}) => api.post(path + '/' + action, payload);
  const items = [...history.all].reverse();
  return (
    <View style={styles.root}>
      <Aurora />
      <SafeAreaView style={s.base} edges={['top', 'left', 'right', 'bottom']}>
        <View style={styles.head}>
          <IconBtn icon="chevron-left" label="Back" size={40} on={close} />
          {group ? (
            <View style={styles.groupIcon}>
              <Icon name="users" size={20} color="white" />
            </View>
          ) : (
            peer && <Avatar person={peer} size={42} />
          )}
          <View style={s.grow}>
            <Text style={styles.title} numberOfLines={1}>
              {group ? r.name : peer?.name || 'Conversation'}
            </Text>
            {typing ? (
              <View style={s.inline}>
                <Equalizer color={palette.mint} height={9} bars={3} />
                <Text style={styles.typing}>typing…</Text>
              </View>
            ) : (
              <Text style={styles.sub} numberOfLines={1}>
                {group ? r.members.length + ' members' : '@' + (peer?.username || '')}
              </Text>
            )}
          </View>
          <IconBtn icon="search" label="Search messages" size={40} on={() => open('search')} />
          <IconBtn icon="ellipsis" label="Conversation settings" size={40} on={() => open('manage')} />
        </View>
        {!!(data.pinned || r.announcement) && (
          <View style={styles.pinned}>
            <Icon name={data.pinned ? 'pin' : 'megaphone'} size={14} color={palette.amber} />
            <Text style={styles.pinnedText} numberOfLines={2}>
              {data.pinned || r.announcement}
            </Text>
          </View>
        )}
        <KeyboardAvoidingView style={s.base} behavior="padding">
          <FlatList
            inverted
            data={items}
            keyExtractor={m => String(m.id)}
            style={s.base}
            contentContainerStyle={styles.list}
            initialNumToRender={16}
            windowSize={9}
            ListHeaderComponent={seen ? <Text style={styles.seen}>Seen ✓✓</Text> : undefined}
            ListFooterComponent={history.canLoad ? <Btn quiet size="sm" label="Earlier messages" on={history.earlier} /> : undefined}
            ListEmptyComponent={
              <View style={styles.empty}>
                {peer && !group && <Avatar person={peer} size={72} />}
                <Text style={s.heading}>Say hello 👋</Text>
                <Text style={s.muted}>Messages here are private to this conversation.</Text>
              </View>
            }
            renderItem={({ item: m }) => {
              const mine = m.user_id === user.id;
              return (
                <Bubble
                  m={m}
                  mine={mine}
                  group={group}
                  author={personOf(r, m.user_id)}
                  image={
                    m.image
                      ? {
                          uri: api.defaults.baseURL + '/conversations/' + id + '/image/' + m.id,
                          headers: { Authorization: 'Bearer ' + token },
                        }
                      : undefined
                  }
                  remove={mine || (mod && r.kind !== 'direct') ? () => confirmDelete(id, m, history.drop) : undefined}
                  pin={
                    mod && group
                      ? () => run(() => api.post('groups/' + id + '/manage', { action: 'pin', message_id: m.id }))
                      : undefined
                  }
                />
              );
            }}
          />
          {!!r.chat && !me.muted ? (
            <View style={styles.composer}>
              <IconBtn
                icon="image"
                label="Send image"
                size={42}
                on={async () => {
                  try {
                    const [file] = await pick({ type: [types.images] });
                    const form = new FormData();
                    form.append('image', { uri: file.uri, name: file.name, type: file.type });
                    await api.post('conversations/' + id + '/image', form, {
                      headers: { 'Content-Type': 'multipart/form-data' },
                    });
                  } catch (e) {
                    if ((e as { code?: string })?.code !== 'OPERATION_CANCELED') throw e;
                  }
                }}
              />
              <View style={styles.input}>
                <TextInput
                  value={body}
                  multiline
                  maxLength={2000}
                  placeholder="Message"
                  placeholderTextColor={palette.faint}
                  style={styles.inputText}
                  onChangeText={text => {
                    set(text);
                    if (text && Date.now() - sent.current > 2500) {
                      sent.current = Date.now();
                      act('typing').catch(() => undefined);
                    }
                  }}
                />
              </View>
              <IconBtn
                icon="send"
                label="Send"
                tone={body.trim() ? 'brand' : 'glass'}
                size={44}
                on={async () => {
                  if (!body.trim()) return;
                  await act('message', { body });
                  set('');
                }}
              />
            </View>
          ) : (
            <Text style={[s.muted, styles.closed]}>Messaging is turned off here.</Text>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
      <Sheet open={sheet === 'search'} close={() => open(undefined)} title="Search messages" tall>
        <MessageSearch key={r.id} room={r} />
      </Sheet>
      <Sheet open={sheet === 'manage'} close={() => open(undefined)} title={group ? 'Group settings' : 'Chat settings'} tall>
        <FlatList
          data={group ? r.members : []}
          keyExtractor={m => String(m.user_id)}
          contentContainerStyle={styles.manage}
          ListHeaderComponent={
            <View style={s.stack}>
              <Row
                icon={data.silent ? 'bell' : 'bell-off'}
                title={data.silent ? 'Enable notifications' : 'Mute notifications'}
                on={() => api.post('conversations/' + id + '/silent', { silent: !data.silent })}
              />
              {group && mod && (
                <Section title="Announcement" icon="megaphone">
                  <Field placeholder="New announcement" value={announcement} onChangeText={announce} />
                  <Btn
                    quiet
                    icon="megaphone"
                    label="Publish"
                    on={() => api.post('groups/' + id + '/manage', { action: 'announcement', announcement })}
                  />
                </Section>
              )}
              {group && owner && (
                <Section title="Add member" icon="user-plus">
                  <Field icon="at-sign" placeholder="Member Suno ID" keyboardType="number-pad" value={invite} onChangeText={enter} />
                  <Btn
                    icon="user-plus"
                    label="Add member"
                    on={() => api.post('groups/' + id + '/invite', { suno_id: invite })}
                  />
                </Section>
              )}
              {group && <Text style={s.kicker}>{'MEMBERS · ' + r.members.length}</Text>}
            </View>
          }
          renderItem={({ item: m }) => (
            <Row
              lead={<Avatar person={m.user} size={40} badge={false} />}
              title={m.user.name}
              subtitle={m.user_id === r.owner_id ? 'Owner' : m.moderator ? 'Admin' : '@' + m.user.username}
              right={
                mod && m.user_id !== r.owner_id && m.user_id !== user.id ? (
                  <View style={s.inline}>
                    {owner && (
                      <IconBtn
                        icon="shield"
                        label={m.moderator ? 'Demote ' + m.user.name : 'Make ' + m.user.name + ' admin'}
                        active={m.moderator}
                        size={36}
                        on={() => api.post('groups/' + id + '/manage', { action: 'admin', user_id: m.user_id })}
                      />
                    )}
                    <IconBtn
                      icon="user-x"
                      label={'Remove ' + m.user.name}
                      size={36}
                      on={() => api.post('groups/' + id + '/manage', { action: 'remove', user_id: m.user_id })}
                    />
                  </View>
                ) : undefined
              }
            />
          )}
          ListFooterComponent={
            group ? (
              <Row
                icon="log-out"
                danger
                title={owner ? 'Close group' : 'Leave group'}
                on={async () => {
                  await act('leave');
                  state({ active: undefined });
                }}
              />
            ) : undefined
          }
        />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.night },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: palette.line,
    backgroundColor: 'rgba(10,7,30,0.6)',
  },
  groupIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: gradient.svip,
  },
  title: { color: 'white', fontSize: 16, ...display('bold') },
  sub: { color: palette.soft, fontSize: 12 },
  typing: { color: palette.mint, fontSize: 12, ...display('semi') },
  pinned: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 12,
    marginTop: 8,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,194,77,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,194,77,0.3)',
  },
  pinnedText: { flex: 1, color: palette.text, fontSize: 13 },
  list: { paddingHorizontal: 12, paddingVertical: 12, gap: 6 },
  line: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, alignSelf: 'flex-start', maxWidth: '86%' },
  lineMine: { alignSelf: 'flex-end' },
  bubble: { paddingHorizontal: 13, paddingTop: 9, paddingBottom: 6, borderRadius: 20, gap: 4, flexShrink: 1 },
  theirs: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: palette.line,
    borderBottomLeftRadius: 6,
  },
  mine: {
    backgroundImage: gradient.brand,
    borderBottomRightRadius: 6,
  },
  author: { color: palette.iris, fontSize: 12, ...display('bold') },
  body: { color: 'white', fontSize: 15, lineHeight: 21 },
  image: { width: 220, height: 160, borderRadius: 14, backgroundColor: palette.plum },
  time: { color: palette.faint, fontSize: 10.5, alignSelf: 'flex-end' },
  timeMine: { color: 'rgba(255,255,255,0.75)' },
  seen: { alignSelf: 'flex-end', color: palette.mint, fontSize: 11.5, ...display('semi') },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 40, transform: [{ scaleY: -1 }] },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 10, paddingVertical: 8 },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: palette.line,
  },
  inputText: { color: 'white', fontSize: 15, paddingVertical: 10 },
  closed: { textAlign: 'center', padding: 14 },
  manage: { gap: 8, paddingBottom: 20 },
});
