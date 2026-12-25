import React, { memo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Member } from '../core';
import { Icon } from '../Art';
import { Halo, Press, Rise } from '../fx';
import { Avatar } from '../ui';
import { seatNumbers } from '../seats';
import { display, glow, gradient, hexAlpha, palette } from '../theme';

type SeatProps = {
  n: number;
  m?: Member;
  mine: boolean;
  locked: boolean;
  pending: boolean;
  owner: boolean;
  speaking: boolean;
  size: number;
  mod: boolean;
  press: (n: number, m?: Member) => void;
  hold: (n: number, m?: Member) => void;
};

const Seat = memo(function SeatView({
  n,
  m,
  mine,
  locked,
  pending,
  owner,
  speaking,
  size,
  mod,
  press,
  hold,
}: SeatProps) {
  const label =
    'Seat ' +
    n +
    ', ' +
    (m ? m.user.name + (m.muted ? ', muted' : '') + (speaking ? ', speaking' : '') : locked ? 'locked' : pending ? 'request pending' : 'open');
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={
        m ? (mine ? 'Leave this seat' : 'View member') : locked ? (mod ? 'Unlock seat' : undefined) : 'Request to speak'
      }
      disabled={!m && locked && !mod}
      onPress={() => press(n, m)}
      onLongPress={() => hold(n, m)}
      scale={0.9}
      style={styles.seat}
    >
      <View style={[styles.slot, { width: size + 8, height: size + 8 }]}>
        {m ? (
          <>
            {speaking && <View style={[styles.aura, { width: size + 8, height: size + 8, borderRadius: size }]} />}
            <Avatar person={m.user} size={size} speaking={speaking} badge={false} />
            {owner && (
              <View style={[styles.role, styles.crown]}>
                <Icon name="crown" size={11} color="#3B2200" stroke={2.6} />
              </View>
            )}
            {!owner && m.moderator && (
              <View style={[styles.role, styles.admin]}>
                <Icon name="shield" size={11} color="white" stroke={2.6} />
              </View>
            )}
            {m.muted && (
              <View style={styles.muted}>
                <Icon name="mic-off" size={11} color="white" stroke={2.6} />
              </View>
            )}
          </>
        ) : (
          <View style={[styles.orb, { width: size, height: size, borderRadius: size / 2 }, locked && styles.orbLocked]}>
            {pending && <Halo size={size} fill={gradient.live} speed={1800} />}
            {pending && <View style={[styles.orbInner, { width: size - 5, height: size - 5, borderRadius: size }]} />}
            <Icon
              name={locked ? 'lock-keyhole' : pending ? 'hand' : 'mic'}
              size={Math.round(size * 0.36)}
              color={locked ? palette.faint : pending ? palette.mint : 'rgba(255,255,255,0.75)'}
              stroke={2.1}
            />
          </View>
        )}
      </View>
      <Text style={[styles.name, mine && styles.mine]} numberOfLines={1}>
        {m ? m.user.name : pending ? 'Pending' : locked ? 'Locked' : String(n)}
      </Text>
    </Press>
  );
});

export function SeatGrid({
  count,
  members,
  locks,
  me,
  ownerId,
  talking,
  mod,
  press,
  hold,
}: {
  count: number;
  members: Member[];
  locks: number[];
  me: Member;
  ownerId: number;
  talking: number[];
  mod: boolean;
  press: (n: number, m?: Member) => void;
  hold: (n: number, m?: Member) => void;
}) {
  const [width, measure] = useState(0);
  const cols = count === 20 ? 5 : 4;
  const cell = width ? width / cols : 0;
  const size = Math.max(40, Math.min(66, Math.floor(cell * 0.68)));
  return (
    <View style={styles.grid} onLayout={e => measure(e.nativeEvent.layout.width)}>
      {seatNumbers(count).map((n, i) => {
        const m = members.find(p => p.seat === n);
        return (
          <Rise key={n} index={i} from="fade" style={{ width: cell || (`${100 / cols}%` as const) }}>
            <Seat
              n={n}
              m={m}
              mine={!!m && m.user_id === me.user_id}
              locked={locks.includes(n)}
              pending={me.requested === n}
              owner={!!m && m.user_id === ownerId}
              speaking={!!m && talking.includes(m.user.suno_id)}
              size={size}
              mod={mod}
              press={press}
              hold={hold}
            />
          </Rise>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  slot: { alignItems: 'center', justifyContent: 'center' },
  seat: { alignItems: 'center', gap: 4, minHeight: 48, paddingHorizontal: 2 },
  aura: {
    position: 'absolute',
    backgroundImage: 'radial-gradient(circle at center, rgba(61,245,181,0.55) 0%, rgba(61,245,181,0) 70%)',
  },
  orb: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundImage:
      'radial-gradient(circle at 32% 26%, rgba(255,255,255,0.38) 0%, rgba(169,139,255,0.22) 30%, rgba(40,24,100,0.55) 70%, rgba(10,6,30,0.85) 100%)',
    boxShadow:
      'inset 0px -6px 12px rgba(0,0,0,0.45), inset 0px 3px 6px rgba(255,255,255,0.18), 0px 8px 16px rgba(0,0,0,0.35)',
  },
  orbLocked: {
    backgroundImage:
      'radial-gradient(circle at 32% 26%, rgba(255,255,255,0.14) 0%, rgba(30,24,60,0.8) 60%, rgba(10,6,30,0.95) 100%)',
    borderColor: palette.line,
  },
  orbInner: { position: 'absolute', backgroundColor: '#1A1240' },
  role: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: palette.night,
  },
  crown: { backgroundImage: gradient.gold, boxShadow: glow(palette.amber, 0.7, 8) },
  admin: { backgroundImage: gradient.brand },
  muted: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: hexAlpha(palette.red, 0.95),
    borderWidth: 2,
    borderColor: palette.night,
  },
  name: { color: palette.text, fontSize: 11, maxWidth: '100%', ...display('semi') },
  mine: { color: palette.mint },
});
