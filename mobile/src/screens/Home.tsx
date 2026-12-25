import React, { useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useIsFocused, useNavigation, NavigationProp } from '@react-navigation/native';
import { Person, Room, run, useData, useSession } from '../core';
import { Icon, type Glyph } from '../Art';
import { CountrySheet } from '../Country';
import { Highlights, Rankings, useNotices } from '../Community';
import { useWallet, WalletPanel } from '../economy';
import { Beat, Float, Press, Rise, Sheen, Sheet, useBack } from '../fx';
import { enter, useTerm } from '../rooms';
import { layout } from '../layout';
import {
  s,
  Avatar,
  Brand,
  Banner,
  Btn,
  Chip,
  Empty,
  Field,
  Grid,
  IconBtn,
  Loading,
  Pager,
  Panel,
  Problem,
  Rail,
  Segmented,
} from '../ui';
import { compact, display, flag, glow, gradient, palette, radius, type } from '../theme';
import { Cover, LivePill, Ribbon, RoomCard } from './RoomCard';
import {
  Agencies,
  AgencySheet,
  Countries,
  CountryRooms,
  HostSheet,
  Hosts,
  useSpotlight,
  type Agency,
  type Host,
} from './Spotlight';

export { RoomCard };

type Nav = NavigationProp<{
  Create: undefined;
  Explore: undefined;
  Messages: undefined;
  Profile: undefined;
}>;
type Listing = { data: Room[]; last_page: number; total: number };

const greet = () => {
  const h = new Date().getHours();
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

function Featured({ rooms, join }: { rooms: Room[]; join: (r: Room) => void }) {
  const { width, fontScale } = useWindowDimensions();
  const { gutter } = layout(width, fontScale);
  const card = Math.min(420, width - gutter * 2 - 30);
  return (
    <ScrollView
      horizontal
      decelerationRate="fast"
      snapToInterval={card + 15}
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -gutter }}
      contentContainerStyle={[styles.rail, { paddingHorizontal: gutter }]}
    >
      {rooms.map((r, i) => (
        <Rise key={r.id} index={i} from="fade">
          <View style={styles.featureEdge}>
            <Press
              accessibilityRole="button"
              accessibilityLabel={'Featured room ' + r.name}
              onPress={() => join(r)}
              scale={0.97}
              style={[styles.feature, { width: card }]}
            >
              <Cover r={r} style={StyleSheet.absoluteFill} />
              <View style={styles.featureShade} />
              <Sheen duration={4600} />
              <View style={s.between}>
                <LivePill count={r.members_count} />
                <Ribbon official={r.official} />
              </View>
              <View style={styles.featureBody}>
                <Text style={styles.featureName} numberOfLines={2}>
                  {r.name}
                </Text>
                <View style={s.inline}>
                  <Avatar person={r.owner} size={26} badge={false} />
                  <Text style={styles.featureOwner} numberOfLines={1}>
                    {r.owner.name + '  ·  ' + flag(r.country) + '  ' + r.category}
                  </Text>
                </View>
              </View>
            </Press>
          </View>
        </Rise>
      ))}
    </ScrollView>
  );
}

const actions: { key: string; icon: Glyph; label: string; fill: string; dark?: boolean }[] = [
  { key: 'live', icon: 'mic-vocal', label: 'Go live', fill: gradient.brand },
  { key: 'ranks', icon: 'trophy', label: 'Rankings', fill: gradient.gold, dark: true },
  { key: 'wallet', icon: 'coins', label: 'Top up', fill: gradient.sunset },
  { key: 'friends', icon: 'users', label: 'Friends', fill: gradient.live },
];

function Quick({ on }: { on: (key: string) => void }) {
  return (
    <View style={styles.quick}>
      {actions.map((a, i) => (
        <Rise key={a.key} index={i} style={styles.quickCell}>
          <Press accessibilityRole="button" accessibilityLabel={a.label} onPress={() => on(a.key)} scale={0.9} style={styles.quickItem}>
            {i === 0 ? (
              <Beat duration={2400}>
                <View style={[styles.quickOrb, { backgroundImage: a.fill }]}>
                  <Icon name={a.icon} size={22} color="white" stroke={2.3} />
                </View>
              </Beat>
            ) : (
              <View style={[styles.quickOrb, { backgroundImage: a.fill }]}>
                <Icon name={a.icon} size={22} color={a.dark ? '#3B2200' : 'white'} stroke={2.3} />
              </View>
            )}
            <Text style={styles.quickText} numberOfLines={1}>
              {a.label}
            </Text>
          </Press>
        </Rise>
      ))}
    </View>
  );
}

const sorts = [
  ['popular', 'Popular'],
  ['new', 'New'],
  ['following', 'Following'],
  ['saved', 'Saved'],
] as const;

export function Home({ user }: { user: Person }) {
  const navigation = useNavigation<Nav>();
  const online = useSession(v => v.online);
  const [q, search] = useState(''),
    [searching, showSearch] = useState(false),
    [country, setCountry] = useState(''),
    [page, go] = useState(1),
    [filter, sort] = useState('popular'),
    [topic, pickTopic] = useState(''),
    [openOnly, toggleOpen] = useState(false),
    [places, showPlaces] = useState(false),
    [ranks, showRanks] = useState(false),
    [wallet, showWallet] = useState(false),
    [locked, ask] = useState<Room>(),
    [password, pass] = useState(''),
    [host, openHost] = useState<Host>(),
    [agency, openAgency] = useState<Agency>(),
    [scrollKey, resetScroll] = useState(0);
  const term = useTerm(q);
  const cats = useData<string[]>('categories');
  const coins = useWallet();
  const notices = useNotices();
  const spot = useSpotlight();
  const unread = notices.data?.data.filter(n => !n.read_at).length || 0;
  const filtered = !!(q || country || topic || openOnly || filter !== 'popular');
  const rooms = useData<Listing>(
    'rooms?country=' +
      encodeURIComponent(country) +
      '&category=' +
      encodeURIComponent(topic) +
      '&public=' +
      Number(openOnly) +
      '&' +
      filter +
      '=1&page=' +
      page +
      '&q=' +
      encodeURIComponent(term),
  );
  const list = rooms.data?.data || [];
  const featured = !filtered && page === 1 ? list.filter(r => r.featured || r.official) : [];
  const discover = !filtered && page === 1 ? spot.data : undefined;
  const join = (r: Room) => {
    if (r.private) {
      pass('');
      ask(r);
      return;
    }
    run(() => enter(r));
  };
  const reset = () => {
    search('');
    showSearch(false);
    setCountry('');
    sort('popular');
    pickTopic('');
    toggleOpen(false);
    go(1);
  };
  const pickCountry = (code: string) => {
    setCountry(code);
    go(1);
    resetScroll(k => k + 1);
  };
  // Back closes search and clears filters before leaving Home.
  const focused = useIsFocused();
  useBack(focused && (searching || filtered || page > 1), reset);

  return (
    <>
      <ScrollView
        key={scrollKey}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.page}
        refreshControl={
          <RefreshControl
            refreshing={!!rooms.isRefetching}
            onRefresh={() => {
              rooms.refetch();
              notices.refetch();
              spot.refetch();
            }}
            colors={[palette.magenta, palette.violet]}
            progressBackgroundColor={palette.dusk}
            tintColor={palette.iris}
          />
        }
      >
        <View style={styles.inner}>
          <Rise from="fade">
            <View style={s.between}>
              <Brand size={38} />
              <View style={s.inline}>
                {!!coins.data && (
                  <Press
                    accessibilityRole="button"
                    accessibilityLabel={coins.data.balance.coins + ' coins. Open wallet'}
                    onPress={() => showWallet(true)}
                    style={styles.coins}
                  >
                    <View style={styles.coinDot}>
                      <Icon name="coins" size={13} color="#3B2200" stroke={2.4} />
                    </View>
                    <Text style={styles.coinText}>{compact(coins.data.balance.coins)}</Text>
                    <Icon name="plus" size={13} color={palette.gold} stroke={2.6} />
                  </Press>
                )}
                <IconBtn
                  icon={searching ? 'x' : 'search'}
                  label={searching ? 'Close search' : 'Search rooms'}
                  on={() => {
                    showSearch(!searching);
                    if (searching) search('');
                  }}
                />
                <IconBtn icon="bell" label="Notifications" badge={unread || undefined} on={() => navigation.navigate('Messages')} />
              </View>
            </View>
          </Rise>
          <Rise from="fade" index={1}>
            <View style={styles.hello}>
              <Sheen duration={5200} />
              <Avatar person={user} size={48} />
              <View style={s.grow}>
                <Text style={styles.helloSmall}>{greet() + ','}</Text>
                <Text style={styles.helloName} numberOfLines={1}>
                  {user.name.split(' ')[0]}
                  <Text style={styles.wave}> ✦</Text>
                </Text>
              </View>
              <View style={[styles.status, online && styles.statusOn]}>
                <View style={[styles.statusDot, online && styles.statusDotOn]} />
                <Text style={[styles.statusText, online && styles.statusTextOn]}>{online ? 'Live sync' : 'Auto refresh'}</Text>
              </View>
            </View>
          </Rise>
          {searching && (
            <Rise>
              <Field
                autoFocus
                icon="search"
                maxLength={80}
                placeholder="Room name or ID"
                value={q}
                onChangeText={v => {
                  search(v);
                  go(1);
                }}
              />
            </Rise>
          )}
          {!filtered && page === 1 && (
            <Quick
              on={key =>
                key === 'live'
                  ? navigation.navigate('Create')
                  : key === 'ranks'
                  ? showRanks(true)
                  : key === 'wallet'
                  ? showWallet(true)
                  : navigation.navigate('Explore')
              }
            />
          )}
          {featured.length ? (
            <Featured rooms={featured} join={join} />
          ) : (
            !filtered && (
              <Rise index={2}>
                <Banner tag="SUNO • LIVE AUDIO" title="Your stage awaits">
                  <Text style={styles.bannerBody}>Start a room and bring your people together.</Text>
                  <Btn tone="light" icon="mic-vocal" label="Go live" size="sm" on={() => navigation.navigate('Create')} />
                </Banner>
              </Rise>
            )
          )}
          {discover && (
            <>
              <Countries data={discover.countries} pick={pickCountry} />
              <Hosts data={discover.hosts} open={openHost} />
              <Agencies data={discover.agencies} hosts={discover.hosts} open={openAgency} />
              {discover.sections.map(sec => (
                <CountryRooms key={sec.code} section={sec} join={join} more={() => pickCountry(sec.code)} />
              ))}
            </>
          )}
          <View style={styles.allHead}>
            <Text style={s.heading}>{country ? flag(country) + '  Rooms in ' + country : 'All live rooms'}</Text>
            {!!rooms.data?.total && <Text style={styles.total}>{compact(rooms.data.total)}</Text>}
          </View>
          <Segmented
            items={sorts}
            value={filter}
            change={v => {
              sort(v);
              go(1);
            }}
          />
          <Rail>
            <Chip emoji={country ? flag(country) : '🌍'} label={country || 'All countries'} active={!!country} on={() => showPlaces(true)} />
            <Chip
              icon="lock-keyhole-open"
              label="Public only"
              active={openOnly}
              on={() => {
                toggleOpen(!openOnly);
                go(1);
              }}
            />
            {['', ...(cats.data || [])].map(c => (
              <Chip
                key={c || 'all'}
                label={c || 'All topics'}
                icon={c ? undefined : 'sparkles'}
                active={topic === c}
                on={() => {
                  pickTopic(c);
                  go(1);
                }}
              />
            ))}
          </Rail>
          {filtered && (
            <View style={s.between}>
              <Text style={s.muted}>
                {[rooms.data?.total != null ? rooms.data.total + ' rooms' : '', country, topic, openOnly ? 'Public' : '']
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              <Btn compact quiet size="sm" icon="refresh-cw" label="Reset" on={reset} />
            </View>
          )}
          {rooms.isLoading ? (
            <Loading rows={2} tall />
          ) : rooms.error ? (
            <Problem error={rooms.error} retry={rooms.refetch} />
          ) : !list.length ? (
            <Empty
              icon={filtered ? 'search' : 'radio-tower'}
              title={filtered ? 'No rooms match' : 'Be the first voice'}
              body={filtered ? 'Try another topic or country, or reset your filters.' : 'No rooms are live right now. Start one and invite your friends.'}
              action={filtered ? 'Reset filters' : 'Start a room'}
              on={filtered ? reset : () => navigation.navigate('Create')}
            />
          ) : (
            <Grid min={150} max={4}>
              {list.map((r, i) => (
                <RoomCard key={r.id} r={r} index={i} join={join} />
              ))}
            </Grid>
          )}
          <Pager
            go={next => {
              go(next);
              resetScroll(k => k + 1);
            }}
            page={page}
            last={rooms.data?.last_page}
          />
          <Highlights openRanks={() => showRanks(true)} />
        </View>
      </ScrollView>
      <CountrySheet all open={places} close={() => showPlaces(false)} value={country} select={pickCountry} />
      <HostSheet
        host={host}
        close={() => openHost(undefined)}
        agencies={spot.data?.agencies || []}
        askPassword={r => {
          pass('');
          ask(r);
        }}
      />
      <AgencySheet agency={agency} hosts={spot.data?.hosts || []} close={() => openAgency(undefined)} openHost={openHost} />
      <Sheet open={!!locked} close={() => ask(undefined)} title="Private room">
        {locked && (
          <View style={styles.sheet}>
            <View style={s.inline}>
              <Float>
                <View style={styles.lockOrb}>
                  <Icon name="lock-keyhole" size={24} color="white" />
                </View>
              </Float>
              <View style={s.grow}>
                <Text style={s.heading} numberOfLines={1}>
                  {locked.name}
                </Text>
                {!!locked.owner && <Text style={s.muted}>{'Hosted by ' + locked.owner.name}</Text>}
              </View>
            </View>
            <Field autoFocus placeholder="Room password" value={password} secureTextEntry onChangeText={pass} />
            <Btn
              size="lg"
              icon="arrow-right"
              label="Enter room"
              on={async () => {
                await enter(locked, password);
                ask(undefined);
              }}
            />
          </View>
        )}
      </Sheet>
      <Panel open={ranks} close={() => showRanks(false)} title="Leaderboard" kicker="THIS MONTH" tint="gold">
        <Rankings />
      </Panel>
      <Panel open={wallet} close={() => showWallet(false)} title="Wallet" kicker="COINS · DIAMONDS" tint="gold">
        <WalletPanel start="coins" />
      </Panel>
    </>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: 130 },
  rail: { gap: 12 },
  inner: { gap: 20, paddingHorizontal: 18, paddingTop: 10, width: '100%', maxWidth: 960, alignSelf: 'center' },
  sheet: { gap: 12, paddingHorizontal: 18 },
  coins: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingLeft: 4,
    paddingRight: 10,
    borderRadius: 19,
    backgroundColor: 'rgba(255,194,61,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,194,61,0.45)',
    boxShadow: glow(palette.amber, 0.25, 12),
  },
  coinDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: gradient.gold,
  },
  coinText: { color: palette.gold, fontSize: 14, ...display('black') },
  hello: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundImage: 'linear-gradient(120deg, rgba(255,61,139,0.22) 0%, rgba(154,77,255,0.16) 50%, rgba(91,91,255,0.12) 100%)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  helloSmall: { color: palette.soft, fontSize: 13 },
  helloName: { color: palette.ink, ...type.title, fontSize: 24, lineHeight: 29 },
  wave: { color: palette.amber },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: palette.glass,
    borderWidth: 1,
    borderColor: palette.line,
  },
  statusOn: { backgroundColor: 'rgba(44,245,176,0.12)', borderColor: 'rgba(44,245,176,0.4)' },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: palette.faint },
  statusDotOn: { backgroundColor: palette.mint, boxShadow: glow(palette.mint, 0.9, 6) },
  statusText: { color: palette.soft, fontSize: 11.5, ...display('semi') },
  statusTextOn: { color: palette.mint },
  quick: { flexDirection: 'row', marginHorizontal: -4 },
  quickCell: { flex: 1, paddingHorizontal: 4 },
  quickItem: {
    alignItems: 'center',
    gap: 7,
    paddingVertical: 12,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(26,12,50,0.6)',
    borderWidth: 1,
    borderColor: palette.line,
  },
  quickOrb: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.38)',
    boxShadow: glow(palette.magenta, 0.4, 16),
  },
  quickText: { color: palette.text, fontSize: 12.5, ...display('semi') },
  bannerBody: { color: 'rgba(255,255,255,0.88)', fontSize: 14.5 },
  featureEdge: { borderRadius: radius.xl + 1.5, padding: 1.5, backgroundImage: gradient.edge, boxShadow: glow(palette.magenta, 0.45, 26) },
  feature: {
    height: 196,
    borderRadius: radius.xl,
    overflow: 'hidden',
    padding: 16,
    justifyContent: 'space-between',
  },
  featureShade: {
    ...StyleSheet.absoluteFill,
    backgroundImage: 'linear-gradient(180deg, rgba(7,3,14,0.15) 0%, rgba(7,3,14,0.88) 100%)',
  },
  featureBody: { gap: 8 },
  featureName: { color: 'white', ...type.title, fontSize: 25, lineHeight: 29 },
  featureOwner: { color: 'rgba(255,255,255,0.86)', fontSize: 13, flexShrink: 1 },
  allHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  total: {
    color: 'white',
    fontSize: 12,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
    overflow: 'hidden',
    backgroundImage: gradient.brand,
    ...display('bold'),
  },
  lockOrb: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: gradient.brand,
    boxShadow: glow(palette.violet, 0.6, 18),
  },
});
