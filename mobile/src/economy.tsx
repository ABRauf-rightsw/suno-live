declare const crypto: { getRandomValues: (bytes: Uint8Array) => Uint8Array };
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Image } from 'react-native';
import { pick, types } from '@react-native-documents/picker';
import {
  Btn,
  Field,
  s,
  Info,
  Card,
  Chip,
  Rail,
  Row,
  Section,
  Badge,
  Avatar,
  avatarUri,
  Loading,
  Problem,
  Empty,
  Amount,
  Grid,
  Segmented,
} from './ui';
import { api, notify, Person, Room, useData } from './core';
import type { GiftInfo } from './room/GiftShow';
import { GiftArt, Icon } from './Art';
import { Halo, Meter, Rise, Sheen, Press, useCountUp, Beat, Float } from './fx';
import {
  compact,
  display,
  glow,
  gradient,
  hexAlpha,
  palette,
  radius,
  type,
} from './theme';

export type Wallet = {
  methods: string[];
  balance: {
    coins: number;
    bonus: number;
    diamonds: number;
    available: number;
    reserved: number;
  };
  prices: Record<string, string>;
  memberships: { tier: string; expires_at: string }[];
  packages: { id: number; name: string; coins: number; paisa: number; bonus: number }[];
  rates?: { minimum: number; fee: number; paisa_per_thousand: number };
  history: { id: number; delta: number; asset: string; balance: number }[];
  requests: { id: number; kind: string; status: string; paisa: number }[];
};
type Group = {
  transfers: { id: number; name: string }[];
  totals: number;
  agency?: { name: string; status: string; code: string };
  host?: { status: string };
  team: { id: number; name: string; status: string }[];
};
export type Gift = GiftInfo;

export const money = (n: number) =>
  'PKR ' + Math.floor(n / 100).toLocaleString() + '.' + String(n % 100).padStart(2, '0');
const pending = new Map<string, string>();
/** Money-moving request with a stable idempotency key per intent. */
export async function pay(kind: string, body: object, extra = '') {
  const key = kind + JSON.stringify(body) + extra;
  const nonce =
    pending.get(key) ||
    Array.from(crypto.getRandomValues(new Uint8Array(16)), b =>
      b.toString(16).padStart(2, '0'),
    ).join('');
  pending.set(key, nonce);
  const result = await api.post('wallet/' + kind, body, {
    headers: {
      'Idempotency-Key': nonce,
      ...(body instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {}),
    },
  });
  pending.delete(key);
  return result.data as { operation: number };
}

export function useWallet(enabled = true) {
  return useData<Wallet>('wallet', enabled);
}

function Balance({
  label,
  value,
  icon,
  fill,
  color,
  note,
}: {
  label: string;
  value: number;
  icon: 'coins' | 'gem';
  fill: string;
  color: string;
  note?: string;
}) {
  const shown = useCountUp(value);
  return (
    <View style={[styles.balance, { backgroundImage: fill, boxShadow: glow(color, 0.45, 26) }]}>
      <Sheen duration={4200} />
      <View style={styles.coinOrb}>
        <Icon name={icon} size={22} color="white" stroke={2.2} />
      </View>
      <Text style={styles.balanceLabel}>{label}</Text>
      <Amount value={compact(shown)} style={styles.balanceValue} />
      {!!note && <Text style={styles.balanceNote}>{note}</Text>}
    </View>
  );
}

/** Coin and diamond cards. */
export function WalletSummary({ w }: { w: Wallet }) {
  return (
    <View style={styles.pair}>
      <Balance
        label="COINS"
        value={w.balance.coins}
        icon="coins"
        fill={gradient.gold}
        color={palette.amber}
        note={w.balance.bonus ? '+' + compact(w.balance.bonus) + ' bonus' : 'Spend on gifts & VIP'}
      />
      <Balance
        label="DIAMONDS"
        value={w.balance.diamonds}
        icon="gem"
        fill={gradient.diamond}
        color={palette.cyan}
        note="Earned from gifts"
      />
    </View>
  );
}

export function Memberships({ w }: { w: Wallet }) {
  const active = Object.fromEntries(w.memberships.map(m => [m.tier, m.expires_at]));
  const perks: Record<string, string[]> = {
    VIP: ['Gold animated profile frame', 'VIP badge in rooms and chat', 'Premium entry banner'],
    SVIP: ['Aurora animated frame', 'SVIP crown badge', 'Spotlight entry effect', 'All VIP perks'],
  };
  return (
    <View style={s.stack}>
      {Object.entries(w.prices).map(([tier, cost], i) => {
        const svip = tier === 'SVIP';
        return (
          <Rise key={tier} index={i}>
            <View style={[styles.tier, { backgroundImage: svip ? gradient.svip : gradient.gold, boxShadow: glow(svip ? palette.magenta : palette.amber, 0.5, 30) }]}>
              <Sheen duration={3400} />
              <View style={s.between}>
                <View style={s.inline}>
                  <View style={styles.crownOrb}>
                    <Halo size={52} fill="linear-gradient(135deg, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0) 60%)" speed={4000} />
                    <View style={styles.crownFace}>
                      <Icon name="crown" size={24} color={svip ? palette.magenta : '#B8650F'} stroke={2.3} />
                    </View>
                  </View>
                  <View>
                    <Text style={[styles.tierName, svip && styles.tierLight]}>{tier}</Text>
                    <Text style={[styles.tierPrice, svip && styles.tierLight]}>
                      {cost} coins · 30 days
                    </Text>
                  </View>
                </View>
                {active[tier] && <Badge label="ACTIVE" tone="live" icon="check" />}
              </View>
              {(perks[tier] || []).map(p => (
                <View key={p} style={s.inline}>
                  <Icon name="sparkles" size={14} color={svip ? 'white' : '#7A4300'} />
                  <Text style={[styles.perk, svip && styles.tierLight]}>{p}</Text>
                </View>
              ))}
              {active[tier] && (
                <Text style={[styles.perk, svip && styles.tierLight]}>
                  {'Active until ' + active[tier] + ' UTC'}
                </Text>
              )}
              <Btn
                tone="light"
                icon="crown"
                label={active[tier] ? 'Extend ' + tier : 'Get ' + tier}
                on={async () => {
                  const r = await pay('membership', { tier });
                  notify(tier + ' activated · #' + r.operation, 'success');
                }}
              />
            </View>
          </Rise>
        );
      })}
    </View>
  );
}

export function Recharge({ w }: { w: Wallet }) {
  const [method, choose] = useState(w.methods[0] || 'JazzCash');
  return (
    <View style={s.stack}>
      <Text style={s.muted}>
        Pay with your wallet app, then upload the payment screenshot. Coins are added after review.
      </Text>
      <Rail>
        {w.methods.map(m => (
          <Chip key={m} label={m} icon="smartphone" active={m === method} on={() => choose(m)} />
        ))}
      </Rail>
      <Grid min={150} max={3}>
        {w.packages.map((p, i) => (
          <Rise key={p.id} index={i}>
            <Press
              accessibilityRole="button"
              accessibilityLabel={p.coins + ' coins for ' + money(p.paisa)}
              style={styles.pack}
              onPress={async () => {
                try {
                  const [f] = await pick({ type: [types.images] });
                  const body = new FormData();
                  body.append('proof', {
                    uri: f.uri,
                    name: f.name || 'payment.jpg',
                    type: f.type || 'image/jpeg',
                  });
                  body.append('method', method);
                  body.append('package_id', String(p.id));
                  const r = await pay('recharge', body, method + p.id + f.uri);
                  notify('Payment proof sent · #' + r.operation, 'success');
                } catch (e) {
                  if ((e as { code?: string })?.code !== 'OPERATION_CANCELED')
                    notify(e instanceof Error ? e.message : 'Upload failed', 'error');
                }
              }}
            >
              {!!p.bonus && (
                <View style={styles.bonus}>
                  <Text style={styles.bonusText}>{'+' + compact(p.bonus)}</Text>
                </View>
              )}
              <View style={styles.packCoin}>
                <Icon name="coins" size={26} color="#7A4300" stroke={2.2} />
              </View>
              <Text style={styles.packCoins}>{compact(p.coins)}</Text>
              <Text style={s.small}>coins</Text>
              <View style={styles.packPrice}>
                <Text style={styles.packPriceText}>{money(p.paisa)}</Text>
              </View>
            </Press>
          </Rise>
        ))}
      </Grid>
    </View>
  );
}

export function Earnings({ w }: { w: Wallet }) {
  const [method, choose] = useState(w.methods[0] || 'JazzCash'),
    [amount, change] = useState(''),
    [destination, set] = useState(''),
    [diamonds, convert] = useState('');
  if (!w.rates)
    return (
      <Empty
        icon="gem"
        title="Earnings are for hosts"
        body="Join an agency as a host to convert diamonds you receive into cash."
      />
    );
  const rates = w.rates;
  const preview = Math.floor((Number(diamonds) || 0) / 1000) * rates.paisa_per_thousand;
  return (
    <View style={s.stack}>
      <Card variant="gold">
        <Text style={s.kicker}>CASH BALANCE</Text>
        <Amount value={money(w.balance.available)} />
        <Text style={s.muted}>{money(w.balance.reserved) + ' reserved in pending withdrawals'}</Text>
      </Card>
      <Section title="Convert diamonds" icon="gem">
        <Card>
          <Text style={s.muted}>
            {'1,000 diamonds = ' + money(rates.paisa_per_thousand) + ' · host and agency earnings only'}
          </Text>
          <Field
            icon="gem"
            placeholder="Diamonds to convert"
            keyboardType="number-pad"
            value={diamonds}
            onChangeText={convert}
          />
          {!!preview && <Text style={s.gold}>{'≈ ' + money(preview)}</Text>}
          <Btn
            tone="live"
            icon="arrow-down-to-line"
            label="Convert to PKR"
            on={async () => {
              const r = await pay('convert', { diamonds });
              convert('');
              notify('Converted · #' + r.operation, 'success');
            }}
          />
        </Card>
      </Section>
      <Section title="Withdraw" icon="arrow-up-right">
        <Card>
          <Text style={s.muted}>
            {'Minimum ' + money(rates.minimum) + ' · fee ' + money(rates.fee)}
          </Text>
          <Rail>
            {w.methods.map(m => (
              <Chip key={m} label={m} active={m === method} on={() => choose(m)} />
            ))}
          </Rail>
          <Field
            icon="wallet"
            placeholder="Amount in PKR"
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={change}
          />
          <Field
            icon="user-round"
            placeholder="Account holder and account number"
            value={destination}
            onChangeText={set}
          />
          <Btn
            icon="arrow-up-right"
            label={'Request withdrawal via ' + method}
            on={async () => {
              const paisa = Math.round(Number(amount.replace(/,/g, '')) * 100);
              if (!paisa || paisa < 0) throw Error('Enter an amount in PKR.');
              const r = await pay('withdraw', { paisa, destination, method });
              change('');
              notify('Withdrawal requested · #' + r.operation, 'success');
            }}
          />
        </Card>
      </Section>
    </View>
  );
}

const statusTone: Record<string, 'live' | 'gold' | 'danger' | 'glass'> = {
  approved: 'live',
  paid: 'live',
  completed: 'live',
  pending: 'gold',
  review: 'gold',
  processing: 'gold',
  rejected: 'danger',
  cancelled: 'glass',
};
export function History({ w }: { w: Wallet }) {
  return (
    <View style={s.stack}>
      {!!w.requests.length && (
        <Section title="Requests" icon="receipt">
          {w.requests.map((p, i) => (
            <Rise key={p.id} index={i}>
              <Row
                icon={p.kind === 'withdraw' ? 'arrow-up-right' : 'arrow-down-to-line'}
                tone={p.kind === 'withdraw' ? palette.rose : palette.mint}
                title={p.kind.charAt(0).toUpperCase() + p.kind.slice(1) + ' · ' + money(p.paisa)}
                subtitle={'#' + p.id}
                right={
                  <View style={styles.request}>
                    <Badge label={p.status.toUpperCase()} tone={statusTone[p.status] || 'glass'} />
                    {p.status === 'pending' && p.kind === 'withdraw' && (
                      <Pressable
                        accessibilityRole="button"
                        hitSlop={8}
                        onPress={() =>
                          pay('cancel', { id: p.id })
                            .then(r => notify('Withdrawal cancelled · #' + r.operation, 'success'))
                            .catch(e => notify(e?.response?.data?.message || 'Could not cancel', 'error'))
                        }
                      >
                        <Text style={styles.cancel}>Cancel</Text>
                      </Pressable>
                    )}
                  </View>
                }
              />
            </Rise>
          ))}
        </Section>
      )}
      <Section title="Recent activity" icon="history">
        {!w.history.length && <Info>No transactions yet.</Info>}
        {w.history.slice(0, 20).map((p, i) => (
          <Rise key={p.id} index={i}>
            <Row
              icon={p.asset === 'diamonds' ? 'gem' : p.asset === 'coins' || p.asset === 'bonus' ? 'coins' : 'wallet'}
              tone={p.delta >= 0 ? palette.mint : palette.rose}
              title={(p.delta >= 0 ? '+' : '') + p.delta.toLocaleString() + ' ' + p.asset}
              subtitle={'Balance ' + p.balance.toLocaleString()}
            />
          </Rise>
        ))}
      </Section>
    </View>
  );
}

/** Full wallet with tabs for coins, VIP, earnings and history. */
export function WalletPanel({ start = 'coins' }: { start?: string }) {
  const { data: w, error, refetch } = useWallet();
  const [tab, set] = useState(start);
  if (error) return <Problem error={error} retry={refetch} />;
  if (!w) return <Loading rows={3} tall />;
  return (
    <View style={s.stack}>
      <WalletSummary w={w} />
      <Segmented
        items={[
          ['coins', 'Recharge'],
          ['vip', 'VIP'],
          ['earn', 'Earnings'],
          ['history', 'History'],
        ]}
        value={tab}
        change={set}
      />
      {tab === 'coins' && <Recharge w={w} />}
      {tab === 'vip' && <Memberships w={w} />}
      {tab === 'earn' && <Earnings w={w} />}
      {tab === 'history' && <History w={w} />}
    </View>
  );
}

const teamTone: Record<string, 'live' | 'gold' | 'danger' | 'glass'> = {
  approved: 'live',
  pending: 'gold',
  review: 'gold',
  rejected: 'danger',
};
export function Team() {
  const { data, error, refetch } = useData<Group>('agencies');
  const [kind, toggle] = useState('agency'),
    [value, set] = useState(''),
    [verification, note] = useState('');
  if (!data) return error ? <Problem error={error} retry={refetch} /> : <Loading rows={2} />;
  return (
    <View style={s.stack}>
      {(data.host || data.agency) && (
        <Card variant="hero" sheen>
          <Text style={s.kicker}>DIAMOND CREDITS THIS MONTH</Text>
          <View style={s.inline}>
            <Icon name="gem" size={26} color={palette.cyan} />
            <Amount value={compact(data.totals)} />
          </View>
        </Card>
      )}
      {!!data.transfers.length && (
        <Section title="Transfer requests" icon="arrow-up-right">
          {data.transfers.map(t => (
            <Card key={t.id}>
              <Text style={s.label}>{t.name}</Text>
              <Text style={s.muted}>Wants to move to another agency</Text>
              <View style={s.row}>
                <Btn size="sm" tone="live" icon="check" label="Send for review" on={() => api.post('transfers/' + t.id, { status: 'review' })} />
                <Btn size="sm" quiet icon="x" label="Reject" on={() => api.post('transfers/' + t.id, { status: 'rejected' })} />
              </View>
            </Card>
          ))}
        </Section>
      )}
      {data.agency ? (
        <>
          <Card>
            <View style={s.between}>
              <View style={s.inline}>
                <View style={styles.agencyOrb}>
                  <Icon name="building-2" size={22} color="white" />
                </View>
                <View style={s.grow}>
                  <Text style={s.heading}>{data.agency.name}</Text>
                  <Text style={s.small}>Your agency</Text>
                </View>
              </View>
              <Badge label={data.agency.status.toUpperCase()} tone={teamTone[data.agency.status] || 'glass'} />
            </View>
            {data.agency.status === 'approved' && (
              <View style={styles.invite}>
                <Text style={s.small}>INVITE CODE</Text>
                <Text selectable style={styles.code}>
                  {data.agency.code}
                </Text>
                <Text style={s.small}>Hosts enter this code to join your agency.</Text>
              </View>
            )}
          </Card>
          <Section title={'Hosts · ' + data.team.length} icon="users">
            {!data.team.length && <Info>No hosts yet. Share your invite code.</Info>}
            {data.team.map((h, i) => (
              <Rise key={h.id} index={i}>
                <Card>
                  <View style={s.between}>
                    <Text style={s.label}>{h.name}</Text>
                    <Badge label={h.status.toUpperCase()} tone={teamTone[h.status] || 'glass'} />
                  </View>
                  {h.status === 'pending' && (
                    <View style={s.row}>
                      <Btn size="sm" tone="live" icon="check" label="Refer for approval" on={() => api.post('hosts/' + h.id, { status: 'review' })} />
                      <Btn size="sm" quiet icon="x" label="Reject" on={() => api.post('hosts/' + h.id, { status: 'rejected' })} />
                    </View>
                  )}
                </Card>
              </Rise>
            ))}
          </Section>
        </>
      ) : data.host ? (
        <Card>
          <View style={s.between}>
            <Text style={s.heading}>Host application</Text>
            <Badge label={data.host.status.toUpperCase()} tone={teamTone[data.host.status] || 'glass'} />
          </View>
          {data.host.status === 'approved' && (
            <>
              <Text style={s.muted}>Moving agencies? Enter the new agency’s invite code.</Text>
              <Field icon="key-round" placeholder="New agency invite code" value={value} onChangeText={set} />
              <Btn
                icon="arrow-right"
                label="Request transfer"
                on={async () => {
                  await api.post('transfers', { code: value });
                  notify('Transfer requested', 'success');
                }}
              />
            </>
          )}
        </Card>
      ) : (
        <Card>
          <Segmented
            items={[
              ['agency', 'Start an agency'],
              ['host', 'Become a host'],
            ]}
            value={kind}
            change={toggle}
          />
          <Text style={s.muted}>
            {kind === 'agency'
              ? 'Build a team of hosts and earn from their diamond income.'
              : 'Host rooms, receive gifts and convert diamonds to cash.'}
          </Text>
          <Field
            icon={kind === 'agency' ? 'building-2' : 'key-round'}
            placeholder={kind === 'agency' ? 'Agency name' : 'Invite code'}
            value={value}
            onChangeText={set}
          />
          <Field
            icon="shield-check"
            placeholder="Contact and verification information"
            value={verification}
            onChangeText={note}
            multiline
          />
          <Btn
            icon="arrow-right"
            label="Submit application"
            on={async () => {
              await api.post('agencies/' + kind, {
                verification,
                [kind === 'agency' ? 'name' : 'code']: value,
              });
              notify('Application submitted', 'success');
            }}
          />
        </Card>
      )}
    </View>
  );
}

export type Battle = {
  battle?: { user_id: number; opponent_id: number; starts_at?: string; ends_at: string };
  scores: Record<number, number>;
};
const parse = (v: string) => Date.parse(v.includes('T') ? v : v.replace(' ', 'T') + 'Z');
function useCountdown(until?: string) {
  const [now, tick] = useState(Date.now());
  useEffect(() => {
    if (!until) return;
    const t = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [until]);
  if (!until) return '';
  const left = Math.max(0, Math.floor((parse(until) - now) / 1000));
  return Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
}

/** Head-to-head PK progress between two seated speakers. */
export function BattleBar({ room, data }: { room: Room; data?: Battle }) {
  const b = data?.battle;
  const clock = useCountdown(b?.ends_at);
  const left = room.members.find(m => m.user_id === b?.user_id)?.user;
  const right = room.members.find(m => m.user_id === b?.opponent_id)?.user;
  const a = useCountUp((b && data?.scores[b.user_id]) || 0);
  const z = useCountUp((b && data?.scores[b.opponent_id]) || 0);
  if (!b || !left || !right || parse(b.ends_at) < Date.now()) return null;
  const total = a + z;
  return (
    <Rise from="up">
      <View style={styles.pk}>
        <View style={s.between}>
          <View style={styles.pkSide}>
            <Avatar person={left} size={30} badge={false} />
            <Text style={styles.pkName} numberOfLines={1}>{left.name}</Text>
          </View>
          <Beat duration={1200}>
            <View style={styles.vs}>
              <Icon name="swords" size={14} color="white" stroke={2.4} />
              <Text style={styles.vsText}>{b.starts_at ? 'PK ' + clock : 'INVITE'}</Text>
            </View>
          </Beat>
          <View style={[styles.pkSide, styles.pkRight]}>
            <Text style={styles.pkName} numberOfLines={1}>{right.name}</Text>
            <Avatar person={right} size={30} badge={false} />
          </View>
        </View>
        <View style={styles.pkTrack}>
          <View style={styles.pkFill}>
            <Meter value={total ? a / total : 0.5} fill="linear-gradient(90deg, #FF4F8B 0%, #FF9A4D 100%)" track="linear-gradient(90deg, #3F7BFF 0%, #3FE0FF 100%)" height={12} />
          </View>
        </View>
        <View style={s.between}>
          <Text style={styles.pkScore}>{compact(a)}</Text>
          {!b.starts_at && <Text style={s.small}>Waiting for the challenge to be accepted</Text>}
          <Text style={styles.pkScore}>{compact(z)}</Text>
        </View>
      </View>
    </Rise>
  );
}

const quantities = [1, 5, 10, 66, 99];
/** Gift selection: recipient, gift and quantity, then send. */
/** Gift picture: the uploaded icon (PNG, WebP or animated GIF) or built-in art. */
export function GiftIcon({ gift, size }: { gift: Gift; size: number }) {
  return gift.icon ? (
    <Image source={{ uri: avatarUri(gift.icon) }} style={{ width: size, height: size }} resizeMode="contain" />
  ) : (
    <GiftArt name={gift.name} size={size} />
  );
}

export function GiftPanel({
  room,
  user,
  battle,
  sent,
}: {
  room: Room;
  user: Person;
  battle?: Battle;
  sent: (gift: Gift, quantity: number, to: Person) => void;
}) {
  const { data: gifts, isLoading } = useData<Gift[]>('gifts');
  const wallet = useWallet();
  const others = room.members
    .filter(m => m.user_id !== user.id)
    .sort((a, b) => (a.seat ? 0 : 1) - (b.seat ? 0 : 1));
  const [target, set] = useState<number | undefined>(others[0]?.user_id);
  const [giftId, choose] = useState<number>();
  const [shelf, setShelf] = useState('');
  const shelves = [...new Set((gifts || []).map(g => g.category).filter(Boolean))] as string[];
  const shown = (gifts || []).filter(g => !shelf || g.category === shelf);
  const [count, setCount] = useState(1);
  const peer = room.members.find(m => m.user_id === target);
  const gift = gifts?.find(g => g.id === giftId);
  const coins = wallet.data ? wallet.data.balance.coins + wallet.data.balance.bonus : undefined;
  const b = battle?.battle;
  if (!others.length)
    return <Empty icon="users" title="It’s just you here" body="Invite friends to the room to send them gifts." />;
  return (
    <View style={s.stack}>
      <Text style={s.kicker}>SEND TO</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recipients}>
        {others.map(m => (
          <Pressable
            key={m.user_id}
            accessibilityRole="button"
            accessibilityState={{ selected: m.user_id === target }}
            accessibilityLabel={'Send to ' + m.user.name}
            onPress={() => set(m.user_id)}
            style={[styles.recipient, m.user_id === target && styles.recipientOn]}
          >
            <Avatar person={m.user} size={44} badge={false} />
            <Text style={styles.recipientName} numberOfLines={1}>
              {m.user.name}
            </Text>
            {!!m.seat && <Text style={styles.seatTag}>{'Mic ' + m.seat}</Text>}
          </Pressable>
        ))}
      </ScrollView>
      {isLoading ? (
        <Loading rows={1} />
      ) : !gifts?.length ? (
        <Info>No gifts are available right now.</Info>
      ) : (
        <>
        {shelves.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shelves}>
            {['', ...shelves].map(c => (
              <Pressable
                key={c || 'all'}
                accessibilityRole="tab"
                accessibilityState={{ selected: shelf === c }}
                onPress={() => setShelf(c)}
                style={[styles.shelf, shelf === c && styles.shelfOn]}
              >
                <Text style={[styles.shelfText, shelf === c && styles.shelfTextOn]}>{c || 'All'}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
        <View style={styles.giftGrid}>
          {shown.map((g, i) => {
            const on = g.id === giftId;
            return (
              <Rise key={g.id} index={i} style={styles.giftCell}>
                <Press
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={g.name + ', ' + g.coins + ' coins'}
                  onPress={() => choose(g.id)}
                  style={[styles.gift, on && styles.giftOn]}
                >
                  {on ? (
                    <Float duration={1400}>
                      <GiftIcon gift={g} size={52} />
                    </Float>
                  ) : (
                    <GiftIcon gift={g} size={48} />
                  )}
                  {!!g.animation && <View style={styles.motionTag}><Icon name="sparkles" size={9} color="white" stroke={2.6} /></View>}
                  <Text style={styles.giftName} numberOfLines={1}>
                    {g.name}
                  </Text>
                  <View style={s.inline}>
                    <Icon name="coins" size={12} color={palette.amber} />
                    <Text style={styles.giftPrice}>{compact(g.coins || 0)}</Text>
                  </View>
                </Press>
              </Rise>
            );
          })}
        </View>
        </>
      )}
      <View style={s.between}>
        <View style={s.inline}>
          <Icon name="coins" size={16} color={palette.amber} />
          <Text style={s.label}>{coins === undefined ? '—' : compact(coins)}</Text>
        </View>
        <View style={styles.qty}>
          {quantities.map(q => (
            <Pressable
              key={q}
              accessibilityRole="button"
              accessibilityLabel={'Quantity ' + q}
              accessibilityState={{ selected: q === count }}
              onPress={() => setCount(q)}
              style={[styles.qtyItem, q === count && styles.qtyOn]}
            >
              <Text style={[styles.qtyText, q === count && styles.qtyTextOn]}>{'×' + q}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <Btn
        tone="gold"
        size="lg"
        icon="gift"
        disabled={!gift || !peer}
        label={gift && peer ? 'Send ' + count + ' × ' + gift.name + ' · ' + compact(gift.coins * count) : 'Choose a gift'}
        on={async () => {
          if (!gift || !peer) return;
          await pay('gift', { room_id: room.id, recipient_id: target, gift_id: gift.id, quantity: count });
          sent(gift, count, peer.user);
        }}
      />
      {peer && !!peer.seat && (
        <Btn
          quiet
          icon="swords"
          label={b?.opponent_id === user.id && !b.starts_at ? 'Accept PK from ' + peer.user.name : 'Challenge ' + peer.user.name + ' to PK'}
          on={async () => {
            await api.post('battles/' + room.id, { opponent_id: target });
            notify('PK battle request sent', 'success');
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: 12 },
  balance: {
    flex: 1,
    minWidth: 0,
    borderRadius: radius.lg,
    padding: 16,
    gap: 3,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  coinOrb: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.18)',
    marginBottom: 6,
  },
  balanceLabel: { ...type.caption, color: 'rgba(30,15,0,0.7)' },
  balanceValue: { color: '#1E0F00', fontSize: 28 },
  balanceNote: { fontSize: 11.5, color: 'rgba(30,15,0,0.7)', ...display('semi') },
  tier: {
    borderRadius: radius.xl,
    padding: 18,
    gap: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  crownOrb: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  crownFace: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tierName: { fontSize: 26, color: '#3B2200', ...display('black'), letterSpacing: 1 },
  tierPrice: { fontSize: 13, color: '#5A3600', ...display('semi') },
  tierLight: { color: 'white' },
  perk: { fontSize: 13.5, color: '#3B2200', ...display('medium'), flexShrink: 1 },
  pack: {
    alignItems: 'center',
    gap: 2,
    paddingVertical: 16,
    paddingHorizontal: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: hexAlpha(palette.amber, 0.35),
    backgroundImage:
      'linear-gradient(160deg, rgba(255,194,77,0.20) 0%, rgba(255,255,255,0.03) 100%)',
    overflow: 'hidden',
  },
  packCoin: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: gradient.gold,
    boxShadow: glow(palette.amber, 0.6, 18),
    marginBottom: 6,
  },
  packCoins: { color: palette.ink, fontSize: 22, ...type.number },
  packPrice: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: palette.glassHi,
  },
  packPriceText: { color: palette.gold, fontSize: 12, ...display('bold') },
  bonus: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
    backgroundImage: gradient.sunset,
  },
  bonusText: { color: 'white', fontSize: 10.5, ...display('black') },
  request: { alignItems: 'flex-end', gap: 6 },
  cancel: { color: palette.rose, fontSize: 12.5, ...display('semi') },
  agencyOrb: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: gradient.brand,
  },
  invite: {
    padding: 14,
    gap: 4,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: palette.lineHi,
    alignItems: 'center',
  },
  code: { color: palette.gold, fontSize: 24, letterSpacing: 3, ...display('black') },
  pk: {
    padding: 12,
    gap: 8,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(14,9,38,0.78)',
    borderWidth: 1,
    borderColor: palette.lineHi,
  },
  pkSide: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 },
  pkRight: { justifyContent: 'flex-end' },
  pkName: { color: 'white', fontSize: 12.5, flexShrink: 1, ...display('semi') },
  vs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundImage: gradient.danger,
    boxShadow: glow(palette.red, 0.6, 14),
  },
  vsText: { color: 'white', fontSize: 11.5, ...display('black') },
  pkTrack: { borderRadius: 99, overflow: 'hidden' },
  pkFill: {},
  pkScore: { color: 'white', fontSize: 15, ...type.number },
  recipients: { gap: 10, paddingVertical: 2 },
  recipient: {
    width: 74,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  recipientOn: {
    borderColor: hexAlpha(palette.amber, 0.7),
    backgroundColor: hexAlpha(palette.amber, 0.12),
  },
  recipientName: { color: palette.text, fontSize: 11.5, maxWidth: 66, ...display('semi') },
  seatTag: { color: palette.mint, fontSize: 10, ...display('bold') },
  giftGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  shelves: { gap: 8, paddingVertical: 2 },
  shelf: {
    paddingHorizontal: 14,
    minHeight: 34,
    justifyContent: 'center',
    borderRadius: 99,
    backgroundColor: palette.glass,
    borderWidth: 1,
    borderColor: palette.line,
  },
  shelfOn: { backgroundImage: gradient.brand, borderColor: 'rgba(255,255,255,0.35)', boxShadow: glow(palette.magenta, 0.45, 12) },
  shelfText: { color: palette.soft, fontSize: 13, ...display('semi') },
  shelfTextOn: { color: 'white', ...display('bold') },
  motionTag: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: gradient.brand,
  },
  giftCell: { width: '25%', padding: 4 },
  gift: {
    alignItems: 'center',
    gap: 3,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.glass,
  },
  giftOn: {
    borderColor: palette.amber,
    backgroundImage:
      'linear-gradient(160deg, rgba(255,194,77,0.32) 0%, rgba(255,79,139,0.14) 100%)',
    boxShadow: glow(palette.amber, 0.5, 16),
  },
  giftName: { color: palette.ink, fontSize: 12, maxWidth: '92%', ...display('semi') },
  giftPrice: { color: palette.gold, fontSize: 11.5, ...display('bold') },
  qty: { flexDirection: 'row', gap: 4, flexShrink: 1 },
  qtyItem: {
    minWidth: 40,
    minHeight: 36,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: palette.glass,
    borderWidth: 1,
    borderColor: palette.line,
  },
  qtyOn: { backgroundImage: gradient.gold, borderColor: palette.amber },
  qtyText: { color: palette.text, fontSize: 12.5, ...display('bold') },
  qtyTextOn: { color: '#3B2200' },
});
