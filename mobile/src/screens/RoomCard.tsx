import React, { memo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { api, Person, Room } from '../core';
import { Icon } from '../Art';
import { Equalizer, Press, Rise, Sheen } from '../fx';
import { s, Avatar, Faces, IconBtn, TierBadge, avatarUri } from '../ui';
import { compact, coverFor, display, flag, glow, gradient, palette, radius } from '../theme';

export function Cover({ r, style }: { r: Room; style: object }) {
  return r.cover ? (
    <Image source={{ uri: avatarUri(r.cover) }} style={style} />
  ) : (
    <View style={[style, { backgroundImage: coverFor(r.id) }]}>
      <View style={styles.coverArt}>
        <View style={styles.coverRing} />
        <Icon name="audio-lines" size={56} color="rgba(255,255,255,0.4)" stroke={1.6} />
      </View>
    </View>
  );
}

export function LivePill({ count }: { count?: number }) {
  return (
    <View style={styles.live}>
      <Equalizer color="white" height={10} bars={3} />
      <Text style={styles.liveText}>{count === undefined ? 'LIVE' : compact(count)}</Text>
    </View>
  );
}

export function Ribbon({ official }: { official?: boolean }) {
  return (
    <View style={[styles.ribbon, { backgroundImage: official ? gradient.live : gradient.gold }]}>
      <Icon name={official ? 'badge-check' : 'star'} size={11} color={official ? 'white' : '#3B2200'} stroke={2.6} />
      <Text style={[styles.ribbonText, !official && styles.ribbonDark]}>{official ? 'OFFICIAL' : 'FEATURED'}</Text>
    </View>
  );
}

/** Square room tile: cover with live meter, name and host over a glassy fade. */
export const RoomCard = memo(function RoomTile({
  r,
  index,
  join,
}: {
  r: Room;
  index: number;
  join: (r: Room) => void;
}) {
  const people = r.members?.map(m => m.user).filter(Boolean) as Person[] | undefined;
  const special = r.official || r.featured;
  return (
    <Rise index={index}>
      <View style={[styles.edge, special && styles.edgeOn]}>
        <Press
          accessibilityRole="button"
          accessibilityLabel={'Join ' + r.name + ', ' + r.members_count + ' listening'}
          onPress={() => join(r)}
          scale={0.95}
          style={styles.card}
        >
          <Cover r={r} style={styles.cover} />
          <View style={styles.shade} />
          {special && <Sheen duration={4200} />}
          <View style={styles.topRow}>
            <LivePill count={r.members_count} />
            <IconBtn
              icon={r.bookmarked ? 'bookmark-check' : 'bookmark'}
              label={r.bookmarked ? 'Remove from saved' : 'Save room'}
              size={32}
              color={r.bookmarked ? palette.amber : 'white'}
              on={() => (r.bookmarked ? api.delete('bookmarks/' + r.id) : api.put('bookmarks/' + r.id))}
            />
          </View>
          {special && (
            <View style={styles.ribbonSpot}>
              <Ribbon official={r.official} />
            </View>
          )}
          <View style={styles.info}>
            <View style={s.inline}>
              <Text style={styles.flag}>{flag(r.country)}</Text>
              <View style={styles.tag}>
                <Text style={styles.tagText} numberOfLines={1}>
                  {r.category}
                </Text>
              </View>
              {r.private && (
                <View style={styles.lock}>
                  <Icon name="lock-keyhole" size={11} color="white" stroke={2.4} />
                </View>
              )}
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {r.name}
            </Text>
            <View style={s.inline}>
              <Avatar person={r.owner} size={20} frame={false} badge={false} />
              <Text style={styles.owner} numberOfLines={1}>
                {r.owner.name}
              </Text>
              <TierBadge tier={r.owner.tier} />
            </View>
            {!!people?.length && people.length > 1 && <Faces people={people} size={18} max={4} />}
          </View>
        </Press>
      </View>
    </Rise>
  );
});

const styles = StyleSheet.create({
  edge: { borderRadius: radius.lg + 2, padding: 1, backgroundColor: palette.line },
  edgeOn: { backgroundImage: gradient.edge, boxShadow: glow(palette.magenta, 0.35, 18) },
  card: {
    aspectRatio: 0.78,
    borderRadius: radius.lg,
    backgroundColor: palette.plum,
    overflow: 'hidden',
    boxShadow: '0px 14px 28px rgba(0,0,0,0.45)',
  },
  cover: { ...StyleSheet.absoluteFill, width: '100%', height: '100%', backgroundColor: palette.plum },
  coverArt: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 50 },
  coverRing: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    top: '18%',
  },
  shade: {
    ...StyleSheet.absoluteFill,
    backgroundImage:
      'linear-gradient(180deg, rgba(7,3,14,0.5) 0%, rgba(7,3,14,0) 26%, rgba(7,3,14,0.15) 48%, rgba(7,3,14,0.92) 100%)',
  },
  topRow: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  live: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundImage: gradient.danger,
    boxShadow: glow(palette.red, 0.5, 10),
  },
  liveText: { color: 'white', fontSize: 11, ...display('black') },
  ribbonSpot: { position: 'absolute', top: 46, left: 8 },
  ribbon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  ribbonText: { color: 'white', fontSize: 9.5, letterSpacing: 0.8, ...display('black') },
  ribbonDark: { color: '#3B2200' },
  info: { position: 'absolute', left: 10, right: 10, bottom: 10, gap: 5 },
  flag: { fontSize: 15 },
  tag: {
    flexShrink: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  tagText: { color: 'white', fontSize: 10.5, ...display('semi') },
  lock: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  name: { color: 'white', fontSize: 15.5, letterSpacing: -0.2, ...display('black') },
  owner: { color: 'rgba(255,255,255,0.82)', fontSize: 12, flexShrink: 1 },
});
