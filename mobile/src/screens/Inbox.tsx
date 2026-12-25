import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation, NavigationProp } from '@react-navigation/native';
import { api, Person, Room, run, useData, useSession } from '../core';
import { Icon } from '../Art';
import { History } from '../Calls';
import { Notices } from '../Community';
import { Press, Rise, Sheet } from '../fx';
import { enter, useTerm } from '../rooms';
import {
  s,
  Avatar,
  Empty,
  Field,
  Header,
  IconBtn,
  Loading,
  Page,
  Pager,
  Panel,
  Problem,
  Row,
  Segmented,
} from '../ui';
import { display, glow, gradient, palette, radius } from '../theme';

type Listing = { data: Room[]; last_page: number; total: number };

function peerOf(r: Room, me: Person) {
  return r.members.find(m => m.user_id !== me.id)?.user || r.owner;
}

function Conversation({
  r,
  user,
  index,
  more,
}: {
  r: Room;
  user: Person;
  index: number;
  more: (r: Room) => void;
}) {
  const peer = peerOf(r, user);
  const group = r.kind === 'group';
  const title = group ? r.name : peer?.name || r.name || 'Conversation';
  const unread = r.unread || 0;
  return (
    <Rise index={index}>
      <Press
        accessibilityRole="button"
        accessibilityLabel={
          title + (unread ? ', ' + unread + ' unread' : '') + (r.kind === 'call' ? ', call' : '')
        }
        accessibilityHint="Long press for options"
        onPress={() => run(() => enter(r))}
        onLongPress={() => more(r)}
        scale={0.98}
        style={[styles.row, unread > 0 && styles.rowUnread]}
      >
        {group ? (
          <View style={styles.groupIcon}>
            <Icon name="users" size={22} color="white" />
          </View>
        ) : (
          <Avatar person={peer} size={52} />
        )}
        <View style={s.grow}>
          <View style={s.inline}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {!!r.bookmarked && <Icon name="pin" size={13} color={palette.amber} />}
            {!!r.silent && <Icon name="bell-off" size={13} color={palette.faint} />}
          </View>
          <Text
            style={[styles.preview, unread > 0 && styles.previewUnread]}
            numberOfLines={1}
          >
            {r.kind === 'call'
              ? r.closed_at
                ? 'Call ended'
                : r.answered_at
                ? 'Call in progress'
                : 'Ringing…'
              : r.preview || (group ? r.members_count + ' members' : 'Say hello 👋')}
          </Text>
        </View>
        {r.kind === 'call' ? (
          <View style={styles.callTag}>
            <Icon name="phone" size={15} color={palette.mint} />
          </View>
        ) : unread > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Text>
          </View>
        ) : (
          <Icon name="chevron-right" size={18} color={palette.faint} />
        )}
      </Press>
    </Rise>
  );
}

const filters = [
  ['popular', 'All'],
  ['unread', 'Unread'],
  ['saved', 'Pinned'],
] as const;

export function Messages({ user }: { user: Person }) {
  const navigation = useNavigation<NavigationProp<{ Explore: undefined }>>();
  const typing = useSession(v => v.typing);
  const [q, search] = useState(''),
    [page, go] = useState(1),
    [filter, sort] = useState('popular'),
    [menu, show] = useState<Room>(),
    [alerts, showAlerts] = useState(false),
    [scrollKey, resetScroll] = useState(0);
  const term = useTerm(q);
  const rooms = useData<Listing>(
    'rooms?inbox=1&' + filter + '=1&page=' + page + '&q=' + encodeURIComponent(term),
  );
  const list = rooms.data?.data || [];
  const filtered = !!(q || filter !== 'popular');
  return (
    <>
      <Page key={scrollKey} refresh={rooms.refetch}>
        <Header
          kicker="INBOX"
          title="Messages"
          subtitle={typing ? 'Someone is typing…' : 'Chats, groups and calls'}
          right={
            <>
              <IconBtn icon="bell" label="All notifications" on={() => showAlerts(true)} />
              <IconBtn
                icon="user-plus"
                label="Find people"
                tone="brand"
                on={() => navigation.navigate('Explore')}
              />
            </>
          }
        />
        <Segmented
          items={filters}
          value={filter}
          change={v => {
            sort(v);
            go(1);
          }}
        />
        <Field
          icon="search"
          maxLength={80}
          placeholder="Search conversations"
          value={q}
          onChangeText={v => {
            search(v);
            go(1);
          }}
        />
        <Notices />
        {rooms.isLoading ? (
          <Loading rows={4} />
        ) : rooms.error ? (
          <Problem error={rooms.error} retry={rooms.refetch} />
        ) : !list.length ? (
          <Empty
            icon={filtered ? 'search' : 'messages-square'}
            title={filtered ? 'No matches' : 'Start a conversation'}
            body={
              filtered
                ? 'Try another search or filter.'
                : 'Find people in Discover to chat, call or start a group.'
            }
            action={filtered ? undefined : 'Find people'}
            on={filtered ? undefined : () => navigation.navigate('Explore')}
          />
        ) : (
          <View style={styles.list}>
            {list.map((r, i) => (
              <Conversation key={r.id} r={r} user={user} index={i} more={show} />
            ))}
          </View>
        )}
        <Pager
          go={next => {
            go(next);
            resetScroll(k => k + 1);
          }}
          page={page}
          last={rooms.data?.last_page}
        />
        <History uid={user.id} />
      </Page>
      <Sheet open={!!menu} close={() => show(undefined)} title="Conversation">
        {menu && (
          <View style={s.stack}>
            <Row
              icon="message-circle"
              title="Open"
              on={async () => {
                await enter(menu);
                show(undefined);
              }}
            />
            {menu.kind !== 'call' && (
              <Row
                icon="pin"
                tone={palette.amber}
                title={menu.bookmarked ? 'Unpin chat' : 'Pin chat'}
                on={async () => {
                  await (menu.bookmarked
                    ? api.delete('bookmarks/' + menu.id)
                    : api.put('bookmarks/' + menu.id));
                  show(undefined);
                }}
              />
            )}
            {menu.kind === 'call' && (
              <Row
                icon="phone-off"
                danger
                title="Decline or end"
                on={async () => {
                  await api.post('rooms/' + menu.id + '/leave');
                  show(undefined);
                }}
              />
            )}
          </View>
        )}
      </Sheet>
      <Panel open={alerts} close={() => showAlerts(false)} title="Notifications" kicker="ACTIVITY">
        <Notices all />
      </Panel>
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 74,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.lg,
    backgroundColor: palette.glass,
    borderWidth: 1,
    borderColor: palette.line,
  },
  rowUnread: {
    backgroundImage:
      'linear-gradient(120deg, rgba(154,77,255,0.22) 0%, rgba(255,79,184,0.08) 100%)',
    borderColor: 'rgba(169,139,255,0.35)',
  },
  groupIcon: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: gradient.svip,
  },
  title: { color: palette.ink, fontSize: 15.5, flexShrink: 1, ...display('bold') },
  preview: { color: palette.soft, fontSize: 13.5 },
  previewUnread: { color: palette.text, ...display('medium') },
  badge: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 7,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: gradient.brand,
    boxShadow: glow(palette.magenta, 0.6, 10),
  },
  badgeText: { color: 'white', fontSize: 11.5, ...display('black') },
  callTag: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(61,245,181,0.14)',
  },
});
