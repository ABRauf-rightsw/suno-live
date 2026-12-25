/**
 * Home discovery sections fed by GET /spotlight: live rooms by country,
 * top hosts (live first) and agencies with their hosts.
 */
import React, { memo } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { api, Person, Room, run, useData } from '../core';
import { Icon } from '../Art';
import { Equalizer, Press, Ripple, Rise, Sheen, Sheet } from '../fx';
import { create, enter } from '../rooms';
import { layout } from '../layout';
import { s, Avatar, Badge, Btn, Empty, Section, TierBadge } from '../ui';
import { compact, display, flag, glow, gradient, hexAlpha, palette, radius } from '../theme';
import { RoomCard } from './RoomCard';

export type Host = Person & {
  agency_id: number;
  score: number;
  online: boolean;
  live?: { id: number; name: string; private: boolean } | null;
};
export type Agency = {
  id: number;
  name: string;
  country: string;
  owner: string;
  avatar?: string;
  hosts: number;
  score: number;
};
export type Spotlight = {
  countries: { code: string; name: string; rooms: number }[];
  sections: { code: string; name: string; rooms: Room[] }[];
  agencies: Agency[];
  hosts: Host[];
};

export const useSpotlight = () => useData<Spotlight>('spotlight');

/** Horizontal rail that bleeds to the screen edges. */
function Strip({ children }: { children: React.ReactNode }) {
  const { width, fontScale } = useWindowDimensions();
  const { gutter } = layout(width, fontScale);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -gutter }}
      contentContainerStyle={[styles.strip, { paddingHorizontal: gutter }]}
    >
      {children}
    </ScrollView>
  );
}

const countryFills = [gradient.brand, gradient.live, gradient.sunset, gradient.svip, gradient.diamond, gradient.gold];

export function Countries({ data, pick }: { data: Spotlight['countries']; pick: (code: string) => void }) {
  if (!data.length) return null;
  return (
    <Section title="Explore by country" icon="globe">
      <Strip>
        {data.map((c, i) => (
          <Rise key={c.code} index={i} from="fade">
            <Press
              accessibilityRole="button"
              accessibilityLabel={c.name + ', ' + c.rooms + ' live rooms'}
              onPress={() => pick(c.code)}
              scale={0.94}
              style={styles.country}
            >
              <View style={[styles.flagOrb, { backgroundImage: countryFills[i % countryFills.length] }]}>
                <Text style={styles.flagBig}>{flag(c.code)}</Text>
              </View>
              <Text style={styles.countryName} numberOfLines={1}>
                {c.name}
              </Text>
              <View style={styles.liveCount}>
                <View style={styles.liveDot} />
                <Text style={styles.liveCountText}>{compact(c.rooms) + ' live'}</Text>
              </View>
            </Press>
          </Rise>
        ))}
      </Strip>
    </Section>
  );
}

/** Live rooms of one country as a rail, with "See all" applying the filter. */
export function CountryRooms({
  section,
  join,
  more,
}: {
  section: Spotlight['sections'][number];
  join: (r: Room) => void;
  more: () => void;
}) {
  if (!section.rooms.length) return null;
  return (
    <Section title={flag(section.code) + '  ' + section.name} action="See all" on={more}>
      <Strip>
        {section.rooms.map((r, i) => (
          <View key={r.id} style={styles.roomSlot}>
            <RoomCard r={r} index={i} join={join} />
          </View>
        ))}
      </Strip>
    </Section>
  );
}

const HostCard = memo(function HostTile({ h, index, open }: { h: Host; index: number; open: (h: Host) => void }) {
  return (
    <Rise index={index} from="fade">
      <Press
        accessibilityRole="button"
        accessibilityLabel={h.name + (h.live ? ', live now' : '')}
        onPress={() => open(h)}
        scale={0.94}
        style={[styles.host, h.live && styles.hostLive]}
      >
        {!!h.live && <Sheen duration={3800} />}
        <View style={styles.hostFace}>
          {!!h.live && <Ripple size={74} color={palette.magenta} rings={2} speed={1600} />}
          <Avatar person={h} size={66} badge={false} />
        </View>
        {h.live ? (
          <View style={styles.liveTag}>
            <Equalizer color="white" height={9} bars={3} />
            <Text style={styles.liveTagText}>LIVE</Text>
          </View>
        ) : (
          <View style={[styles.presence, h.online && styles.presenceOn]} />
        )}
        <Text style={styles.hostName} numberOfLines={1}>
          {h.name}
        </Text>
        <View style={s.inline}>
          <Text style={styles.hostFlag}>{flag(h.country)}</Text>
          <Icon name="heart" size={11} color={palette.rose} fill={palette.rose} />
          <Text style={styles.hostScore}>{compact(h.score)}</Text>
        </View>
      </Press>
    </Rise>
  );
});

export function Hosts({ data, open }: { data: Host[]; open: (h: Host) => void }) {
  if (!data.length) return null;
  return (
    <Section title="Top hosts" icon="mic-vocal">
      <Strip>
        {data.map((h, i) => (
          <HostCard key={h.id} h={h} index={i} open={open} />
        ))}
      </Strip>
    </Section>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map(w => Array.from(w)[0]?.toUpperCase() || '')
    .join('');

export function Agencies({ data, hosts, open }: { data: Agency[]; hosts: Host[]; open: (a: Agency) => void }) {
  if (!data.length) return null;
  return (
    <Section title="Top agencies" icon="building-2">
      <Strip>
        {data.map((a, i) => {
          const team = hosts.filter(h => h.agency_id === a.id);
          return (
            <Rise key={a.id} index={i} from="fade">
              <Press
                accessibilityRole="button"
                accessibilityLabel={a.name + ' agency, ' + a.hosts + ' hosts'}
                onPress={() => open(a)}
                scale={0.95}
                style={styles.agency}
              >
                <View style={[styles.agencyGlow, { backgroundImage: countryFills[i % countryFills.length] }]} />
                <Sheen duration={5200} />
                <View style={s.between}>
                  <View style={[styles.agencyBadge, { backgroundImage: countryFills[(i + 1) % countryFills.length] }]}>
                    <Text style={styles.agencyInitials}>{initials(a.name)}</Text>
                  </View>
                  {i < 3 && (
                    <View style={styles.rank}>
                      <Icon name="trophy" size={12} color="#3B2200" stroke={2.4} />
                      <Text style={styles.rankText}>{'#' + (i + 1)}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.agencyName} numberOfLines={1}>
                  {a.name}
                </Text>
                <Text style={styles.agencyMeta} numberOfLines={1}>
                  {flag(a.country) + '  ' + a.hosts + (a.hosts === 1 ? ' host' : ' hosts')}
                </Text>
                <View style={s.between}>
                  <View style={styles.faces}>
                    {team.slice(0, 3).map((h, k) => (
                      <View key={h.id} style={[styles.face, k > 0 && styles.faceOverlap]}>
                        <Avatar person={h} size={24} frame={false} badge={false} />
                      </View>
                    ))}
                  </View>
                  <View style={s.inline}>
                    <Icon name="gem" size={12} color={palette.cyan} />
                    <Text style={styles.agencyScore}>{compact(a.score)}</Text>
                  </View>
                </View>
              </Press>
            </Rise>
          );
        })}
      </Strip>
    </Section>
  );
}

/** Join a host's room (asking for a password when needed) or show their card. */
export function HostSheet({
  host,
  close,
  agencies,
  askPassword,
}: {
  host?: Host;
  close: () => void;
  agencies: Agency[];
  askPassword: (r: Room) => void;
}) {
  const agency = host && agencies.find(a => a.id === host.agency_id);
  return (
    <Sheet open={!!host} close={close} title={host?.name}>
      {host && (
        <View style={styles.sheet}>
          <View style={s.inline}>
            <Avatar person={host} size={72} />
            <View style={s.grow}>
              <View style={s.inline}>
                <Text style={s.heading} numberOfLines={1}>
                  {host.name}
                </Text>
                <TierBadge tier={host.tier} />
              </View>
              <Text style={s.muted}>{'@' + host.username + '  ·  ID ' + host.suno_id}</Text>
              <View style={s.row}>
                <Badge label="HOST" tone="gold" icon="mic-vocal" />
                {agency && <Badge label={agency.name.toUpperCase()} icon="building-2" />}
              </View>
            </View>
          </View>
          {!!host.bio && <Text style={s.body}>{host.bio}</Text>}
          {host.live ? (
            <Btn
              size="lg"
              tone="live"
              icon="radio"
              label={'Join live: ' + host.live.name}
              on={async () => {
                const r = { id: host.live!.id, private: host.live!.private } as Room;
                if (r.private) {
                  close();
                  askPassword({ ...r, name: host.live!.name, owner: host } as Room);
                  return;
                }
                await enter(r);
                close();
              }}
            />
          ) : (
            <Text style={s.muted}>{host.online ? 'Online now, not in a room.' : 'Not live right now.'}</Text>
          )}
          <View style={styles.pair}>
            <View style={s.grow}>
              <Btn quiet icon="user-plus" label="Follow" on={() => run(() => api.put('users/' + host.id + '/follow'))} />
            </View>
            <View style={s.grow}>
              <Btn
                quiet
                icon="message-circle"
                label="Message"
                on={async () => {
                  await create({ kind: 'direct', peers: [host.id] });
                  close();
                }}
              />
            </View>
          </View>
        </View>
      )}
    </Sheet>
  );
}

export function AgencySheet({
  agency,
  hosts,
  close,
  openHost,
}: {
  agency?: Agency;
  hosts: Host[];
  close: () => void;
  openHost: (h: Host) => void;
}) {
  const team = agency ? hosts.filter(h => h.agency_id === agency.id) : [];
  return (
    <Sheet open={!!agency} close={close} title={agency?.name} tall>
      {agency && (
        <ScrollView contentContainerStyle={styles.sheet}>
          <View style={styles.agencyHero}>
            <Sheen duration={4200} />
            <View style={[styles.agencyBadge, styles.agencyBadgeBig]}>
              <Text style={[styles.agencyInitials, styles.agencyInitialsBig]}>{initials(agency.name)}</Text>
            </View>
            <View style={s.grow}>
              <Text style={styles.heroName} numberOfLines={1}>
                {agency.name}
              </Text>
              <Text style={styles.heroMeta}>{flag(agency.country) + '  Led by ' + agency.owner}</Text>
            </View>
          </View>
          <View style={styles.pair}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{agency.hosts}</Text>
              <Text style={styles.statLabel}>HOSTS</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{compact(agency.score)}</Text>
              <Text style={styles.statLabel}>GIFTS THIS MONTH</Text>
            </View>
          </View>
          <Text style={s.kicker}>FEATURED HOSTS</Text>
          {team.length ? (
            team.map(h => (
              <Press
                key={h.id}
                accessibilityRole="button"
                onPress={() => {
                  close();
                  openHost(h);
                }}
                style={styles.memberRow}
              >
                <Avatar person={h} size={44} badge={false} />
                <View style={s.grow}>
                  <Text style={s.label} numberOfLines={1}>
                    {h.name}
                  </Text>
                  <Text style={s.small}>{h.live ? 'Live in ' + h.live.name : h.online ? 'Online' : 'Offline'}</Text>
                </View>
                {h.live ? <Badge label="LIVE" tone="danger" /> : <Icon name="chevron-right" size={18} color={palette.soft} />}
              </Press>
            ))
          ) : (
            <Empty icon="mic-vocal" title="No hosts listed yet" body="Hosts appear here once their agency approves them." />
          )}
        </ScrollView>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  strip: { gap: 12, paddingVertical: 4 },
  country: {
    width: 108,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(26,12,50,0.7)',
    borderWidth: 1,
    borderColor: palette.line,
  },
  flagOrb: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
    boxShadow: glow(palette.magenta, 0.4, 16),
  },
  flagBig: { fontSize: 30 },
  countryName: { color: palette.ink, fontSize: 13, maxWidth: 96, ...display('bold') },
  liveCount: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: palette.mint, boxShadow: glow(palette.mint, 0.9, 6) },
  liveCountText: { color: palette.mint, fontSize: 11.5, ...display('semi') },
  roomSlot: { width: 168 },
  host: {
    width: 116,
    alignItems: 'center',
    gap: 5,
    paddingTop: 14,
    paddingBottom: 12,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(26,12,50,0.72)',
    borderWidth: 1,
    borderColor: palette.line,
    overflow: 'hidden',
  },
  hostLive: {
    borderColor: hexAlpha(palette.magenta, 0.6),
    backgroundImage: 'linear-gradient(170deg, rgba(255,61,139,0.30) 0%, rgba(26,12,50,0.75) 70%)',
    boxShadow: glow(palette.magenta, 0.35, 18),
  },
  hostFace: { width: 78, height: 78, alignItems: 'center', justifyContent: 'center' },
  liveTag: {
    marginTop: -14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    backgroundImage: gradient.danger,
    borderWidth: 1.5,
    borderColor: palette.deep,
  },
  liveTagText: { color: 'white', fontSize: 10, letterSpacing: 0.6, ...display('black') },
  presence: {
    marginTop: -12,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: palette.faint,
    borderWidth: 2,
    borderColor: palette.deep,
  },
  presenceOn: { backgroundColor: palette.mint },
  hostName: { color: palette.ink, fontSize: 13.5, maxWidth: 100, ...display('bold') },
  hostFlag: { fontSize: 12 },
  hostScore: { color: palette.soft, fontSize: 11.5, ...display('semi') },
  agency: {
    width: 210,
    gap: 6,
    padding: 14,
    borderRadius: radius.xl,
    backgroundColor: 'rgba(26,12,50,0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
  },
  agencyGlow: { position: 'absolute', top: -60, right: -60, width: 150, height: 150, borderRadius: 75, opacity: 0.45 },
  agencyBadge: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.45)',
  },
  agencyBadgeBig: { width: 64, height: 64, borderRadius: 20, backgroundImage: gradient.gold },
  agencyInitials: { color: 'white', fontSize: 17, ...display('black') },
  agencyInitialsBig: { color: '#3B2200', fontSize: 24 },
  rank: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    backgroundImage: gradient.gold,
  },
  rankText: { color: '#3B2200', fontSize: 11, ...display('black') },
  agencyName: { color: palette.ink, fontSize: 16, marginTop: 4, ...display('black') },
  agencyMeta: { color: palette.soft, fontSize: 12.5 },
  faces: { flexDirection: 'row', minHeight: 26 },
  face: { borderRadius: 14, borderWidth: 2, borderColor: palette.dusk },
  faceOverlap: { marginLeft: -8 },
  agencyScore: { color: palette.cyan, fontSize: 12.5, ...display('bold') },
  sheet: { paddingHorizontal: 18, gap: 14, paddingBottom: 8 },
  pair: { flexDirection: 'row', gap: 10 },
  agencyHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundImage: gradient.hero,
    boxShadow: glow(palette.violet, 0.45, 26),
  },
  heroName: { color: 'white', fontSize: 22, ...display('black') },
  heroMeta: { color: 'rgba(255,255,255,0.88)', fontSize: 13 },
  stat: {
    flex: 1,
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: palette.glass,
    borderWidth: 1,
    borderColor: palette.line,
    gap: 2,
  },
  statValue: { color: palette.ink, fontSize: 24, ...display('black') },
  statLabel: { color: palette.soft, fontSize: 10.5, letterSpacing: 1, ...display('bold') },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: palette.glass,
  },
});
