import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { pick, types } from '@react-native-documents/picker';
import { api, notify, Person, session, useData } from '../core';
import { Icon } from '../Art';
import { Rankings, Security } from '../Community';
import { Team, WalletPanel, WalletSummary, useWallet } from '../economy';
import { Float, Halo, Press, Rise, Sheen, useCountUp } from '../fx';
import {
  s,
  Avatar,
  Badge,
  Btn,
  Card,
  Empty,
  Field,
  IconBtn,
  Page,
  Panel,
  Row,
  Section,
  Segmented,
  Stat,
  TierBadge,
} from '../ui';
import { compact, display, flag, glow, gradient, palette, radius, tiers, type } from '../theme';

type Levels = Record<string, { level: string; score: number; badges: { name: string; icon: string }[] }>;
type Link = { kind: string; peer_id: number; user_id: number };
type Layer = 'wallet' | 'vip' | 'earn' | 'agency' | 'ranks' | 'edit' | 'security' | 'blocked' | undefined;

const metric: Record<string, { label: string; fill: string; icon: 'crown' | 'heart'; color: string }> = {
  wealth: { label: 'Wealth level', fill: gradient.gold, icon: 'crown', color: palette.amber },
  charm: { label: 'Charm level', fill: gradient.sunset, icon: 'heart', color: palette.rose },
};

function LevelCard({ id, value, index }: { id: string; value: Levels[string]; index: number }) {
  const m = metric[id] || { label: id, fill: gradient.brand, icon: 'crown' as const, color: palette.iris };
  const score = useCountUp(value.score);
  return (
    <Rise index={index} style={styles.levelWrap}>
      <View style={[styles.level, { boxShadow: glow(m.color, 0.35, 22) }]}>
        <View style={[styles.levelBadge, { backgroundImage: m.fill }]}>
          <Sheen duration={3800} />
          <Icon name={m.icon} size={20} color="white" stroke={2.3} />
        </View>
        <Text style={s.kicker}>{m.label.toUpperCase()}</Text>
        <Text style={styles.levelName} numberOfLines={1}>
          {value.level || 'Starter'}
        </Text>
        <Text style={s.small}>{compact(score) + ' coins of gifts'}</Text>
        {!!value.badges.length && (
          <View style={styles.medals}>
            {value.badges.map(b => (
              <View key={b.name} style={styles.medal} accessibilityLabel={b.name}>
                <Text style={styles.medalIcon}>{b.icon}</Text>
                <Text style={styles.medalName} numberOfLines={1}>
                  {b.name}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </Rise>
  );
}

export function Profile({ user }: { user: Person }) {
  const levels = useData<Levels>('levels');
  const links = useData<Link[]>('relationships');
  const wallet = useWallet();
  const [layer, show] = useState<Layer>();
  const [bio, set] = useState(user.bio || '');
  const all = links.data || [];
  const following = all.filter(l => l.user_id === user.id && l.kind === 'follow').length;
  const friends = all.filter(
    l => l.user_id === user.id && l.kind === 'friend' && all.some(x => x.user_id === l.peer_id && x.kind === 'friend'),
  ).length;
  const requests = all.filter(
    l => l.peer_id === user.id && l.kind === 'friend' && !all.some(x => x.user_id === user.id && x.peer_id === l.user_id && x.kind === 'friend'),
  ).length;
  const blocked = all.filter(l => l.user_id === user.id && l.kind === 'block');
  const tier = user.tier && tiers[user.tier];
  const close = () => show(undefined);
  return (
    <>
      <Page>
        <Rise from="fade">
          <View style={[styles.hero, tier && { boxShadow: glow(tier.color, 0.5, 34) }]}>
            <View style={[StyleSheet.absoluteFill, { backgroundImage: tier ? tier.gradient : gradient.hero }]} />
            <View style={styles.heroShade} />
            <Sheen duration={5200} />
            <View style={styles.heroTop}>
              <Badge label={'ID ' + user.suno_id} icon="at-sign" />
              <IconBtn icon="settings" label="Settings and security" size={40} on={() => show('security')} />
            </View>
            <View style={styles.portrait}>
              <View style={styles.halo}>
                <Halo size={124} fill={tier ? tier.gradient : 'linear-gradient(135deg, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.05) 60%)'} speed={7000} />
              </View>
              <Float duration={3200}>
                <Avatar person={user} size={104} />
              </Float>
              <View style={styles.camera}>
                <IconBtn
                  icon="camera"
                  label="Update portrait"
                  tone="brand"
                  size={36}
                  on={async () => {
                    try {
                      const [f] = await pick({ type: [types.images] });
                      const form = new FormData();
                      form.append('avatar', { uri: f.uri, type: f.type, name: f.name });
                      await api.post('profile', form, { headers: { 'Content-Type': 'multipart/form-data' } });
                      notify('Portrait updated', 'success');
                    } catch (e) {
                      if ((e as { code?: string })?.code !== 'OPERATION_CANCELED') throw e;
                    }
                  }}
                />
              </View>
            </View>
            <View style={styles.identity}>
              <View style={s.inline}>
                <Text style={styles.name} numberOfLines={1}>
                  {user.name}
                </Text>
                {user.verified && <Icon name="badge-check" size={20} color={palette.cyan} stroke={2.3} />}
              </View>
              <View style={s.row}>
                <TierBadge tier={user.tier} />
                {!!user.is_host && <Badge label="HOST" tone="live" icon="mic" />}
                <Text style={styles.handle}>{'@' + user.username + '  ·  ' + flag(user.country) + ' ' + user.country}</Text>
              </View>
              <Text style={styles.bio} numberOfLines={3}>
                {user.bio || 'Tap edit to tell people about yourself.'}
              </Text>
            </View>
          </View>
        </Rise>
        <Rise index={1}>
          <View style={styles.stats}>
            <Stat label="Following" value={compact(following)} icon="user-check" tone={palette.cyan} />
            <Stat label="Friends" value={compact(friends)} icon="heart" tone={palette.rose} />
            <Stat label="Requests" value={compact(requests)} icon="user-plus" tone={palette.amber} />
          </View>
        </Rise>
        {wallet.data && (
          <Rise index={2}>
            <Press accessibilityRole="button" accessibilityLabel="Open wallet" onPress={() => show('wallet')} scale={0.98}>
              <WalletSummary w={wallet.data} />
            </Press>
          </Rise>
        )}
        {!!levels.data && (
          <Section title="Levels & badges" icon="medal">
            <View style={styles.levels}>
              {Object.entries(levels.data).map(([key, value], i) => (
                <LevelCard key={key} id={key} value={value} index={i} />
              ))}
            </View>
          </Section>
        )}
        <Section title="Account" icon="user-round">
          <Row icon="wallet" tone={palette.amber} title="Wallet & recharge" subtitle="Coins, diamonds and payment proofs" on={() => show('wallet')} />
          <Row
            icon="crown"
            tone={palette.magenta}
            title="VIP & SVIP"
            subtitle={user.tier ? user.tier + ' member · animated frames & entry effects' : 'Unlock animated frames and entry effects'}
            on={() => show('vip')}
          />
          <Row icon="gem" tone={palette.cyan} title="Earnings & withdrawals" subtitle="Convert diamonds and cash out" on={() => show('earn')} />
          <Row icon="building-2" title="Agency & hosting" subtitle="Applications, team and invite codes" on={() => show('agency')} />
          <Row icon="trophy" tone={palette.amber} title="Leaderboard" subtitle="This month’s top receivers" on={() => show('ranks')} />
          <Row icon="user-round" title="Edit profile" subtitle="Bio and privacy" on={() => show('edit')} />
          <Row icon="shield-check" tone={palette.mint} title="Security & devices" subtitle="Push, signed-in devices, deletion" on={() => show('security')} />
          <Row
            icon="ban"
            tone={palette.soft}
            title="Blocked users"
            subtitle={blocked.length ? blocked.length + ' blocked' : 'No one blocked'}
            on={() => show('blocked')}
          />
        </Section>
        <Section title="Session" icon="log-out">
          {['logout', 'logout-all'].map(k => (
            <Row
              key={k}
              icon="log-out"
              danger={k === 'logout-all'}
              title={k === 'logout' ? 'Sign out' : 'Sign out everywhere'}
              on={async () => {
                await api.post('auth/' + k);
                await session('');
              }}
            />
          ))}
        </Section>
      </Page>
      <Panel open={layer === 'wallet' || layer === 'vip' || layer === 'earn'} close={close} title="Wallet" kicker="COINS · DIAMONDS · VIP" tint="gold">
        <WalletPanel start={layer === 'vip' ? 'vip' : layer === 'earn' ? 'earn' : 'coins'} />
      </Panel>
      <Panel open={layer === 'agency'} close={close} title="Agency & hosting" kicker="CREATOR TOOLS">
        <Team />
      </Panel>
      <Panel open={layer === 'ranks'} close={close} title="Leaderboard" kicker="THIS MONTH" tint="gold">
        <Rankings />
      </Panel>
      <Panel open={layer === 'security'} close={close} title="Security & devices" kicker="SETTINGS" tint="live">
        <Security />
      </Panel>
      <Panel open={layer === 'blocked'} close={close} title="Blocked users" kicker="PRIVACY">
        {!blocked.length ? (
          <Empty icon="shield-check" title="No one is blocked" body="People you block can’t message or call you." />
        ) : (
          blocked.map(l => (
            <Row
              key={l.peer_id}
              icon="ban"
              title={'Member #' + l.peer_id}
              right={<Btn size="sm" quiet label="Unblock" on={() => api.delete('users/' + l.peer_id + '/block')} />}
            />
          ))
        )}
      </Panel>
      <Panel open={layer === 'edit'} close={close} title="Edit profile" kicker="ABOUT YOU">
        <Card>
          <Text style={s.kicker}>BIO</Text>
          <Field placeholder="About you" value={bio} onChangeText={set} multiline maxLength={300} />
          <Btn
            icon="check"
            label="Save bio"
            on={async () => {
              await api.post('profile', { bio });
              notify('Bio saved', 'success');
            }}
          />
        </Card>
        <Card>
          <Text style={s.kicker}>PRIVACY</Text>
          <Text style={s.muted}>Choose whether other people can see your gender on your profile.</Text>
          <Segmented
            items={[
              ['show', 'Show gender'],
              ['hide', 'Hide gender'],
            ]}
            value={user.show_gender ? 'show' : 'hide'}
            change={v => {
              if ((v === 'show') !== user.show_gender)
                api
                  .post('profile', { show_gender: v === 'show' })
                  .then(() => notify('Privacy updated', 'success'))
                  .catch(() => notify('Could not update privacy', 'error'));
            }}
          />
        </Card>
      </Panel>
    </>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    gap: 10,
  },
  heroShade: {
    ...StyleSheet.absoluteFill,
    backgroundImage: 'linear-gradient(180deg, rgba(7,3,14,0) 20%, rgba(7,3,14,0.78) 100%)',
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', alignSelf: 'stretch' },
  portrait: { width: 130, height: 130, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 124, height: 124, alignItems: 'center', justifyContent: 'center', opacity: 0.55 },
  camera: { position: 'absolute', right: 2, bottom: 6 },
  identity: { alignItems: 'center', gap: 7, alignSelf: 'stretch' },
  name: { color: 'white', ...type.title, flexShrink: 1 },
  handle: { color: 'rgba(255,255,255,0.85)', fontSize: 13 },
  bio: { color: 'rgba(255,255,255,0.9)', fontSize: 14, textAlign: 'center', lineHeight: 20 },
  stats: { flexDirection: 'row', gap: 10 },
  levels: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  levelWrap: { flex: 1, minWidth: 150 },
  level: {
    gap: 4,
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(26,12,50,0.7)',
    borderWidth: 1,
    borderColor: palette.line,
  },
  levelBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 6,
  },
  levelName: { color: palette.ink, fontSize: 20, ...display('black') },
  medals: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  medal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: palette.glassHi,
  },
  medalIcon: { fontSize: 13 },
  medalName: { color: palette.text, fontSize: 11.5, flexShrink: 1, ...display('semi') },
});
