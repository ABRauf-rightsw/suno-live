/**
 * Full-screen gift animations.
 *
 * An administrator can upload a Lottie JSON (transparent, preferred) or an
 * MP4/WebM video for any gift; it plays over the whole room. Videos are
 * blended with "screen", so effects rendered on black look transparent.
 * Without an upload, a built-in scene plays: vehicles drive across, jets and
 * rockets fly over, animals pounce, small gifts rain down. Purely visual: it
 * never takes touches, and it honours the system "reduce motion" setting.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import LottieView from 'lottie-react-native';
import Video, { ViewType } from 'react-native-video';
import Animated, {
  css,
  Easing,
  FadeIn,
  FadeInUp,
  FadeOut,
  SlideInLeft,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';
import { GiftArt, Icon } from '../Art';
import { Halo, Ripple, useCalm } from '../fx';
import { avatarUri } from '../ui';
import { compact, display, glow, gradient, palette } from '../theme';

export type GiftInfo = {
  id: number;
  name: string;
  coins: number;
  icon?: string | null;
  animation?: string | null;
  animation_type?: 'lottie' | 'video' | null;
  effect?: Effect | null;
  category?: string;
};
export type Effect = 'burst' | 'fly' | 'drive' | 'pounce' | 'rain';
export type Show = {
  key: number;
  name: string;
  count: number;
  from?: string;
  to?: string;
  gift?: GiftInfo;
};

/** Which built-in scene suits a gift when the admin did not choose one. */
export function effectFor(name: string, chosen?: Effect | null): Effect {
  if (chosen) return chosen;
  const n = name.toLowerCase();
  if (/jet|plane|rocket|flight|ufo|dragon/.test(n)) return 'fly';
  if (/train|car|bike|ship|boat|bus|truck|drive/.test(n)) return 'drive';
  if (/lion|tiger|cat|dog|panda|bear|wolf/.test(n)) return 'pounce';
  if (/heart|rose|flower|star|kiss|love|petal/.test(n)) return 'rain';
  return 'burst';
}
/** How long each scene keeps the stage, in ms. */
const LENGTH: Record<Effect, number> = { burst: 3000, fly: 3400, drive: 3800, pounce: 3300, rain: 3400 };

const ease = Easing.bezier(0.45, 0, 0.2, 1);

export function GiftShow({ show, done }: { show: Show; done: () => void }) {
  const calm = useCalm();
  const media = show.gift?.animation ? avatarUri(show.gift.animation) : undefined;
  const [broken, setBroken] = useState(false);
  const effect = effectFor(show.name, show.gift?.effect);
  const playMedia = !!media && !broken && !calm;
  const doneRef = useRef(done);
  doneRef.current = done;
  useEffect(() => {
    // Media can be longer; give it up to 8 s, scenes their own length.
    const t = setTimeout(() => doneRef.current(), playMedia ? 8000 : calm ? 2200 : LENGTH[effect]);
    return () => clearTimeout(t);
  }, [playMedia, calm, effect]);
  return (
    <Animated.View
      pointerEvents="none"
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(360)}
      style={styles.layer}
      accessibilityLiveRegion="polite"
      accessibilityLabel={(show.from || 'Someone') + ' sent ' + show.count + ' ' + show.name + (show.to ? ' to ' + show.to : '')}
    >
      {playMedia ? (
        show.gift?.animation_type === 'video' ? (
          <View style={styles.blend}>
            <Video
              source={{ uri: media }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
              viewType={ViewType.TEXTURE}
              disableFocus
              mixWithOthers="mix"
              volume={0.7}
              repeat={false}
              onEnd={() => doneRef.current()}
              onError={() => setBroken(true)}
            />
          </View>
        ) : (
          <LottieView
            source={{ uri: media! }}
            autoPlay
            loop={false}
            resizeMode="cover"
            style={StyleSheet.absoluteFill}
            onAnimationFinish={() => doneRef.current()}
            onAnimationFailure={() => setBroken(true)}
          />
        )
      ) : calm ? (
        <View style={styles.center}>
          <Animated.View entering={ZoomIn.duration(200)}>
            <Art show={show} size={150} />
          </Animated.View>
        </View>
      ) : effect === 'fly' ? (
        <Fly show={show} />
      ) : effect === 'drive' ? (
        <Drive show={show} />
      ) : effect === 'pounce' ? (
        <Pounce show={show} />
      ) : effect === 'rain' ? (
        <Rain show={show} />
      ) : (
        <Burst show={show} />
      )}
      <Ticket show={show} />
    </Animated.View>
  );
}

/** Uploaded icon when present, otherwise the built-in vector art. */
function Art({ show, size, name }: { show: Show; size: number; name?: string }) {
  const icon = !name && show.gift?.icon ? avatarUri(show.gift.icon) : undefined;
  return icon ? (
    <Image source={{ uri: icon }} style={{ width: size, height: size }} resizeMode="contain" />
  ) : (
    <GiftArt name={name || show.name} size={size} />
  );
}

/** "Ali → Sara  Lion ×3" pill that slides in from the left. */
function Ticket({ show }: { show: Show }) {
  const pump = useSharedValue(0.4);
  useEffect(() => {
    pump.value = withDelay(260, withSequence(withSpring(1.35, { damping: 6, stiffness: 260 }), withSpring(1, { damping: 9 })));
  }, [pump]);
  const count = useAnimatedStyle(() => ({ transform: [{ scale: pump.value }] }));
  return (
    <Animated.View entering={SlideInLeft.springify().damping(15).stiffness(140)} style={styles.ticket}>
      <View style={styles.ticketArt}>
        <Art show={show} size={42} />
      </View>
      <View style={styles.ticketCopy}>
        <Text style={styles.ticketFrom} numberOfLines={1}>
          {show.from || 'Someone'}
        </Text>
        <Text style={styles.ticketTo} numberOfLines={1}>
          {'sent ' + show.name + (show.to ? ' to ' + show.to : '')}
        </Text>
      </View>
      <Animated.Text style={[styles.ticketCount, count]}>{'×' + show.count}</Animated.Text>
      {!!show.gift?.coins && (
        <View style={styles.ticketCoins}>
          <Icon name="coins" size={11} color="#3B2200" stroke={2.6} />
          <Text style={styles.ticketCoinText}>{compact(show.gift.coins * show.count)}</Text>
        </View>
      )}
    </Animated.View>
  );
}

/* ---------- Built-in scenes ---------- */

const puff = css.keyframes({
  '0%': { opacity: 0, transform: [{ scale: 0.3 }] },
  '20%': { opacity: 0.85 },
  '100%': { opacity: 0, transform: [{ scale: 2.2 }] },
});
const streak = css.keyframes({
  from: { opacity: 0, transform: [{ translateX: 0 }] },
  '30%': { opacity: 0.9 },
  to: { opacity: 0, transform: [{ translateX: -420 }] },
});
const bounce = css.keyframes({
  '0%': { transform: [{ translateY: 0 }] },
  '50%': { transform: [{ translateY: -5 }] },
  '100%': { transform: [{ translateY: 0 }] },
});
const spin = css.keyframes({ from: { transform: [{ rotate: '0deg' }] }, to: { transform: [{ rotate: '360deg' }] } });
const flash = css.keyframes({ '0%': { opacity: 0 }, '15%': { opacity: 1 }, '100%': { opacity: 0 } });

function Flash({ tint }: { tint: string }) {
  return <Animated.View style={[StyleSheet.absoluteFill, { backgroundImage: tint }, flashing]} />;
}

function Fly({ show }: { show: Show }) {
  const { width: w, height: h } = useWindowDimensions();
  const rocket = /rocket/i.test(show.name);
  const size = Math.min(w * 0.62, 340);
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withTiming(1, { duration: LENGTH.fly - 200, easing: ease });
  }, [t]);
  const from = { x: -size, y: h * 0.78 };
  const to = { x: w + size * 0.2, y: h * 0.05 };
  const at = (p: number) => ({ x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p - Math.sin(p * Math.PI) * h * 0.08 });
  const body = useAnimatedStyle(() => {
    const p = t.value;
    const x = from.x + (to.x - from.x) * p;
    const y = from.y + (to.y - from.y) * p - Math.sin(p * Math.PI) * h * 0.08;
    return { transform: [{ translateX: x }, { translateY: y - size / 2 }, { rotate: (rocket ? 38 : -22) + 'deg' }, { scale: 0.8 + Math.sin(p * Math.PI) * 0.35 }] };
  });
  const puffs = useMemo(() => Array.from({ length: 12 }, (_, i) => ({ ...at((i + 1) / 13), i })), [w, h]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={StyleSheet.absoluteFill}>
      <Flash tint="radial-gradient(circle at 80% 10%, rgba(46,230,255,0.35) 0%, rgba(7,3,14,0) 60%)" />
      {Array.from({ length: 8 }, (_, i) => (
        <Animated.View
          key={'s' + i}
          style={[
            styles.streak,
            { top: (h * (i + 1)) / 9, left: w * 0.3 + (i % 3) * 60, width: 120 + (i % 4) * 50 },
            flyStreak, { animationDelay: i * 110 },
          ]}
        />
      ))}
      {puffs.map(p => (
        <Animated.View
          key={p.i}
          style={[
            styles.puff,
            { left: p.x + size * 0.1, top: p.y + size * 0.05, width: 40 + p.i * 3, height: 40 + p.i * 3 },
            puffing, { animationDelay: ((p.i + 1) / 13) * (LENGTH.fly - 200) },
          ]}
        />
      ))}
      <Animated.View style={[styles.mover, body, { width: size, height: size }]}>
        <Art show={show} size={size} />
      </Animated.View>
    </View>
  );
}

function Drive({ show }: { show: Show }) {
  const { width: w, height: h } = useWindowDimensions();
  const train = /train|metro|rail/i.test(show.name);
  const unit = Math.min(w * (train ? 0.5 : 0.66), train ? 260 : 360);
  const parts = train ? 3 : 1;
  const total = unit * parts * 0.92;
  const x = useSharedValue(-total);
  useEffect(() => {
    const centre = (w - total) / 2;
    x.value = withSequence(
      withTiming(centre, { duration: 1300, easing: Easing.out(Easing.cubic) }),
      withTiming(centre + 24, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      withTiming(w + 20, { duration: 1300, easing: Easing.in(Easing.cubic) }),
    );
  }, [x, w, total]);
  const row = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const ground = h * 0.58;
  return (
    <View style={StyleSheet.absoluteFill}>
      <Flash tint="radial-gradient(circle at 50% 60%, rgba(255,61,139,0.28) 0%, rgba(7,3,14,0) 65%)" />
      <View style={[styles.road, { top: ground + unit * 0.38 }]} />
      {Array.from({ length: 7 }, (_, i) => (
        <Animated.View
          key={'s' + i}
          style={[
            styles.streak,
            { top: ground - unit * 0.1 + i * (unit * 0.08), left: w * 0.55 + (i % 2) * 40, width: 90 + (i % 3) * 60 },
            driveStreak, { animationDelay: i * 90 },
          ]}
        />
      ))}
      <Animated.View style={[styles.train, row, { top: ground - unit * 0.5, width: total + unit }]}>
        {Array.from({ length: parts }, (_, i) => (
          <Animated.View key={i} style={[bouncing, { marginLeft: -unit * 0.08 * Math.min(i, 1), animationDelay: i * 80 }]}>
            <Art show={show} size={unit} name={train ? (i === parts - 1 ? 'Train' : 'Wagon') : undefined} />
          </Animated.View>
        )).reverse()}
      </Animated.View>
    </View>
  );
}

const rays = `<svg viewBox="-50 -50 100 100"><defs><radialGradient id="r" cx="0" cy="0" r="50" gradientUnits="userSpaceOnUse"><stop stop-color="#FFE08A" stop-opacity=".9"/><stop offset="1" stop-color="#FF3D8B" stop-opacity="0"/></radialGradient></defs>${Array.from(
  { length: 16 },
  (_, i) => `<path d="M0 0 L${(Math.cos(((i * 22.5 - 5) * Math.PI) / 180) * 50).toFixed(1)} ${(Math.sin(((i * 22.5 - 5) * Math.PI) / 180) * 50).toFixed(1)} L${(Math.cos(((i * 22.5 + 5) * Math.PI) / 180) * 50).toFixed(1)} ${(Math.sin(((i * 22.5 + 5) * Math.PI) / 180) * 50).toFixed(1)}Z" fill="url(#r)"/>`,
).join('')}</svg>`;

function Pounce({ show }: { show: Show }) {
  const { width: w } = useWindowDimensions();
  const size = Math.min(w * 0.7, 320);
  const scale = useSharedValue(0.1);
  const shake = useSharedValue(0);
  useEffect(() => {
    scale.value = withSequence(
      withSpring(1.22, { damping: 7, stiffness: 170 }),
      withSpring(1, { damping: 10 }),
      withDelay(1500, withTiming(1.7, { duration: 420, easing: Easing.in(Easing.quad) })),
    );
    shake.value = withDelay(
      520,
      withSequence(...[14, -12, 10, -8, 6, -3, 0].map(v => withTiming(v, { duration: 55 }))),
    );
  }, [scale, shake]);
  const body = useAnimatedStyle(() => ({
    opacity: scale.value > 1.45 ? Math.max(0, (1.7 - scale.value) / 0.25) : 1,
    transform: [{ translateX: shake.value }, { scale: scale.value }],
  }));
  return (
    <View style={[StyleSheet.absoluteFill, styles.center]}>
      <Flash tint="radial-gradient(circle at 50% 45%, rgba(255,194,61,0.42) 0%, rgba(255,61,139,0.16) 40%, rgba(7,3,14,0) 70%)" />
      <Animated.View style={[styles.rays, spinning, { width: size * 2.2, height: size * 2.2 }]}>
        <SvgXml xml={rays} width="100%" height="100%" />
      </Animated.View>
      <View style={styles.ring}>
        <Ripple size={size * 0.9} color={palette.amber} rings={3} speed={1100} />
      </View>
      <Animated.View style={body}>
        <Art show={show} size={size} />
      </Animated.View>
    </View>
  );
}

const fall = css.keyframes({
  from: { transform: [{ translateY: -120 }, { rotate: '-25deg' }] },
  '50%': { transform: [{ translateY: 420 }, { rotate: '20deg' }] },
  to: { transform: [{ translateY: 940 }, { rotate: '-15deg' }] },
});

function Rain({ show }: { show: Show }) {
  const { width: w, height: h } = useWindowDimensions();
  const drops = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        x: ((i * 37) % 100) / 100,
        size: 34 + ((i * 13) % 4) * 12,
        delay: (i % 6) * 180 + Math.floor(i / 6) * 90,
        speed: 2100 + ((i * 7) % 5) * 220,
      })),
    [],
  );
  return (
    <View style={StyleSheet.absoluteFill}>
      <Flash tint="radial-gradient(circle at 50% 40%, rgba(255,61,139,0.32) 0%, rgba(7,3,14,0) 65%)" />
      {drops.map((d, i) => (
        <Animated.View
          key={i}
          style={[
            styles.drop,
            { left: d.x * (w - d.size), width: d.size, height: d.size },
            falling, { animationDuration: d.speed * (h / 900), animationDelay: d.delay },
          ]}
        >
          <Art show={show} size={d.size} />
        </Animated.View>
      ))}
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Animated.View entering={ZoomIn.springify().damping(8).stiffness(150)}>
          <Art show={show} size={Math.min(w * 0.45, 190)} />
        </Animated.View>
      </View>
    </View>
  );
}

const sparks = Array.from({ length: 16 }, (_, i) => {
  const angle = (i / 16) * Math.PI * 2;
  const reach = 120 + (i % 3) * 50;
  return {
    color: [palette.amber, palette.magenta, palette.cyan, '#FFFFFF'][i % 4],
    frames: css.keyframes({
      '0%': { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 0.3 }] },
      '15%': { opacity: 1 },
      '100%': { opacity: 0, transform: [{ translateX: Math.cos(angle) * reach }, { translateY: Math.sin(angle) * reach }, { scale: 1 }] },
    }),
  };
});

function Burst({ show }: { show: Show }) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.center]}>
      <View style={styles.burstGlow} />
      <View style={styles.burst}>
        <Halo size={300} fill={gradient.svip} speed={5000} />
        <View style={styles.hole} />
        {sparks.map((sp, i) => (
          <Animated.View
            key={i}
            style={[
              styles.spark,
              { backgroundColor: sp.color, boxShadow: glow(sp.color, 0.9, 10) },
              sparkTiming, { animationName: sp.frames, animationDelay: (i % 4) * 70 },
            ]}
          />
        ))}
        <LottieView autoPlay loop={false} source={require('../assets/celebrate.json')} style={styles.lottie} />
        <Animated.View entering={ZoomIn.springify().damping(9).stiffness(160)}>
          <Art show={show} size={160} />
        </Animated.View>
      </View>
      <Animated.Text entering={FadeInUp.delay(200)} style={styles.burstName}>
        {show.name}
      </Animated.Text>
    </View>
  );
}

const flyStreak = { animationName: streak, animationDuration: 900, animationIterationCount: 3, animationTimingFunction: 'linear' } as const;
const driveStreak = { animationName: streak, animationDuration: 700, animationIterationCount: 5, animationTimingFunction: 'linear' } as const;
const puffing = { animationName: puff, animationDuration: 1100, animationFillMode: 'both' } as const;
const falling = { animationName: fall, animationFillMode: 'both', animationTimingFunction: 'linear' } as const;
const sparkTiming = { animationDuration: 1300, animationFillMode: 'forwards', animationTimingFunction: 'ease-out' } as const;
const flashing = { animationName: flash, animationDuration: 1600, animationFillMode: 'both' } as const;
const bouncing = { animationName: bounce, animationDuration: 260, animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out' } as const;
const spinning = { animationName: spin, animationDuration: 9000, animationIterationCount: 'infinite', animationTimingFunction: 'linear' } as const;

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, zIndex: 50, elevation: 50, overflow: 'hidden' },
  blend: { ...StyleSheet.absoluteFill, mixBlendMode: 'screen' },
  center: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  mover: { position: 'absolute', left: 0, top: 0 },
  streak: {
    position: 'absolute',
    height: 3,
    borderRadius: 2,
    backgroundImage: 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.85) 100%)',
  },
  puff: {
    position: 'absolute',
    borderRadius: 60,
    backgroundImage: 'radial-gradient(circle at center, rgba(255,255,255,0.85) 0%, rgba(192,140,255,0.45) 45%, rgba(255,255,255,0) 72%)',
  },
  road: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 4,
    backgroundImage: 'linear-gradient(90deg, rgba(255,61,139,0) 0%, #FF3D8B 30%, #2EE6FF 70%, rgba(46,230,255,0) 100%)',
    boxShadow: glow(palette.magenta, 0.8, 18),
  },
  train: { position: 'absolute', left: 0, flexDirection: 'row', alignItems: 'flex-end' },
  rays: { position: 'absolute', opacity: 0.8 },
  ring: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  drop: { position: 'absolute', top: 0 },
  burst: { width: 300, height: 300, alignItems: 'center', justifyContent: 'center' },
  burstGlow: {
    ...StyleSheet.absoluteFill,
    backgroundImage:
      'radial-gradient(circle at center, rgba(255,194,61,0.42) 0%, rgba(255,61,200,0.18) 35%, rgba(7,3,14,0) 70%)',
  },
  hole: {
    position: 'absolute',
    width: 284,
    height: 284,
    borderRadius: 142,
    backgroundImage:
      'radial-gradient(circle at center, rgba(42,18,82,0.92) 0%, rgba(20,8,48,0.7) 60%, rgba(7,3,14,0.2) 100%)',
  },
  spark: { position: 'absolute', width: 9, height: 9, borderRadius: 5 },
  lottie: { position: 'absolute', width: 320, height: 320 },
  burstName: { marginTop: 12, color: 'white', fontSize: 26, letterSpacing: -0.5, ...display('black'), textShadowColor: palette.magenta, textShadowRadius: 18 },
  ticket: {
    position: 'absolute',
    left: 12,
    top: '22%',
    maxWidth: '88%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 5,
    paddingRight: 14,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundImage: 'linear-gradient(90deg, rgba(255,61,139,0.95) 0%, rgba(154,77,255,0.88) 60%, rgba(91,91,255,0.35) 100%)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    boxShadow: glow(palette.magenta, 0.6, 24),
  },
  ticketArt: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7,3,14,0.45)',
  },
  ticketCopy: { flexShrink: 1 },
  ticketFrom: { color: 'white', fontSize: 14.5, ...display('black') },
  ticketTo: { color: 'rgba(255,255,255,0.9)', fontSize: 12, ...display('semi') },
  ticketCount: { color: palette.gold, fontSize: 28, fontStyle: 'italic', ...display('black'), textShadowColor: '#E87A1E', textShadowRadius: 10 },
  ticketCoins: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 99,
    backgroundImage: gradient.gold,
  },
  ticketCoinText: { color: '#3B2200', fontSize: 11, ...display('black') },
});
