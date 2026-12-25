/**
 * Motion and light primitives. Loops run as Reanimated CSS animations on the
 * UI thread; entrances use layout animations. Everything honours the system
 * "reduce motion" setting and animates only transform and opacity.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  PanResponder,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  useWindowDimensions,
  BackHandler,
} from 'react-native';
import Animated, {
  css,
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOut,
  FadeOutUp,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import { gradient, hexAlpha, motion, palette, radius, type } from './theme';
import { useToasts } from './core';
import { Icon } from './Art';

export const useCalm = useReducedMotion;
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const drift = css.keyframes({
  '0%': { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] },
  '50%': { transform: [{ translateX: 40 }, { translateY: -30 }, { scale: 1.18 }] },
  '100%': { transform: [{ translateX: -30 }, { translateY: 26 }, { scale: 0.92 }] },
});
const rise = css.keyframes({
  '0%': { opacity: 0, transform: [{ translateY: 0 }, { scale: 0.6 }] },
  '18%': { opacity: 0.9 },
  '100%': { opacity: 0, transform: [{ translateY: -260 }, { scale: 1.1 }] },
});
const breathe = css.keyframes({
  from: { opacity: 0.35 },
  to: { opacity: 0.85 },
});
const ripple = css.keyframes({
  from: { opacity: 0.75, transform: [{ scale: 1 }] },
  to: { opacity: 0, transform: [{ scale: 1.75 }] },
});
const spin = css.keyframes({
  from: { transform: [{ rotate: '0deg' }] },
  to: { transform: [{ rotate: '360deg' }] },
});
const bar = css.keyframes({
  from: { transform: [{ scaleY: 0.25 }] },
  to: { transform: [{ scaleY: 1 }] },
});
const float = css.keyframes({
  from: { transform: [{ translateY: 0 }] },
  to: { transform: [{ translateY: -8 }] },
});
const sweep = css.keyframes({
  from: { transform: [{ translateX: -220 }, { rotate: '18deg' }] },
  to: { transform: [{ translateX: 420 }, { rotate: '18deg' }] },
});
const beat = css.keyframes({
  '0%': { transform: [{ scale: 1 }] },
  '50%': { transform: [{ scale: 1.08 }] },
  '100%': { transform: [{ scale: 1 }] },
});

type Loop = {
  animationName: ReturnType<typeof css.keyframes>;
  animationDuration: number;
  animationDelay?: number;
  animationIterationCount: 'infinite';
  animationDirection?: 'alternate' | 'normal';
  animationTimingFunction?: 'linear' | 'ease-in-out' | 'ease-out';
};
function loop(
  name: ReturnType<typeof css.keyframes>,
  duration: number,
  extra: Partial<Loop> = {},
): Loop {
  return {
    animationName: name,
    animationDuration: duration,
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
    ...extra,
  };
}

/** Slow-moving aurora of coloured light behind a screen. */
export function Aurora({
  tint = 'brand',
  dense = false,
}: {
  tint?: 'brand' | 'gold' | 'live' | 'room';
  dense?: boolean;
}) {
  const calm = useCalm();
  const { width, height } = useWindowDimensions();
  const size = Math.max(width, 360) * 1.05;
  const colors =
    tint === 'gold'
      ? [palette.amber, palette.rose, palette.violet]
      : tint === 'live'
      ? [palette.mint, palette.cyan, palette.violet]
      : tint === 'room'
      ? [palette.magenta, palette.violet, palette.cyan]
      : [palette.violet, palette.magenta, palette.cyan];
  const blobs = [
    { left: -size * 0.45, top: -size * 0.35, c: colors[0], d: 16000 },
    { left: width - size * 0.5, top: height * 0.22, c: colors[1], d: 21000 },
    { left: -size * 0.2, top: height * 0.62, c: colors[2], d: 18000 },
  ];
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, fx.night]}>
      {blobs.map((b, i) => (
        <Animated.View
          key={i}
          style={[
            fx.abs,
            {
              left: b.left,
              top: b.top,
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundImage: `radial-gradient(circle at center, ${hexAlpha(
                b.c,
                dense ? 0.46 : 0.34,
              )} 0%, ${hexAlpha(b.c, 0.1)} 42%, ${hexAlpha(b.c, 0)} 70%)`,
            },
            !calm &&
              loop(drift, b.d, {
                animationDirection: 'alternate',
                animationDelay: -i * 4000,
              }),
          ]}
        />
      ))}
      <Particles count={dense ? 14 : 9} />
    </View>
  );
}

/** Floating motes of light. Positions are stable per mount. */
export function Particles({
  count = 10,
  color = '#FFFFFF',
}: {
  count?: number;
  color?: string;
}) {
  const calm = useCalm();
  const { width, height } = useWindowDimensions();
  const motes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const r = Math.sin(i * 91.7) * 0.5 + 0.5;
        const q = Math.cos(i * 37.3) * 0.5 + 0.5;
        return {
          left: r * width,
          top: height * (0.35 + q * 0.6),
          size: 2 + Math.round(q * 3),
          duration: 7000 + r * 7000,
          delay: -i * 900,
        };
      }),
    [count, width, height],
  );
  if (calm) return null;
  return (
    <>
      {motes.map((m, i) => (
        <Animated.View
          key={i}
          pointerEvents="none"
          style={[
            fx.abs,
            {
              left: m.left,
              top: m.top,
              width: m.size,
              height: m.size,
              borderRadius: m.size,
              backgroundColor: color,
              boxShadow: `0px 0px 8px ${hexAlpha(color, 0.9)}`,
            },
            loop(rise, m.duration, {
              animationDelay: m.delay,
              animationTimingFunction: 'linear',
            }),
          ]}
        />
      ))}
    </>
  );
}

/** Staggered entrance for list items and sections. */
export function Rise({
  children,
  index = 0,
  style,
  from = 'down',
}: {
  children: React.ReactNode;
  index?: number;
  style?: StyleProp<ViewStyle>;
  from?: 'down' | 'up' | 'fade';
}) {
  const delay = Math.min(index, 10) * motion.stagger;
  const entering =
    from === 'fade'
      ? FadeIn.duration(motion.slow).delay(delay)
      : (from === 'up' ? FadeInUp : FadeInDown)
          .duration(motion.slow)
          .delay(delay)
          .springify()
          .damping(18)
          .stiffness(170);
  return (
    <Animated.View entering={entering} layout={LinearTransition} style={style}>
      {children}
    </Animated.View>
  );
}

/** Pressable that squashes with a spring and springs back. */
export function Press({
  style,
  children,
  scale = 0.95,
  ...props
}: Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  scale?: number;
  children?: React.ReactNode;
}) {
  const pressed = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({
    transform: [{ scale: pressed.value }],
  }));
  return (
    <AnimatedPressable
      {...props}
      onPressIn={e => {
        pressed.value = withSpring(scale, motion.spring);
        props.onPressIn?.(e);
      }}
      onPressOut={e => {
        pressed.value = withSpring(1, motion.spring);
        props.onPressOut?.(e);
      }}
      style={[style, anim]}
    >
      {children}
    </AnimatedPressable>
  );
}

/** Expanding rings for speaking seats, ringing calls and live markers. */
export function Ripple({
  size,
  color = palette.mint,
  active = true,
  rings = 2,
  speed = 1400,
}: {
  size: number;
  color?: string;
  active?: boolean;
  rings?: number;
  speed?: number;
}) {
  const calm = useCalm();
  if (!active) return null;
  return (
    <View
      pointerEvents="none"
      style={[fx.centerAbs, { width: size, height: size }]}
    >
      {Array.from({ length: rings }, (_, i) => (
        <Animated.View
          key={i}
          style={[
            fx.ring,
            calm && fx.still,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor: color,
              boxShadow: `0px 0px 14px ${hexAlpha(color, 0.7)}`,
            },
            !calm &&
              loop(ripple, speed, {
                animationDelay: (i * speed) / rings,
                animationTimingFunction: 'ease-out',
              }),
          ]}
        />
      ))}
    </View>
  );
}

/** A slowly rotating gradient ring: the basis of profile frames. */
export function Halo({
  size,
  fill,
  speed = 6000,
}: {
  size: number;
  fill: string;
  speed?: number;
}) {
  const calm = useCalm();
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        fx.abs,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundImage: fill,
        },
        !calm && loop(spin, speed, { animationTimingFunction: 'linear' }),
      ]}
    />
  );
}

/** Live audio bars. */
export function Equalizer({
  color = palette.mint,
  height = 14,
  bars = 4,
  active = true,
}: {
  color?: string;
  height?: number;
  bars?: number;
  active?: boolean;
}) {
  const calm = useCalm();
  return (
    <View style={[fx.eq, { height }]}>
      {Array.from({ length: bars }, (_, i) => (
        <Animated.View
          key={i}
          style={[
            {
              width: Math.max(2, Math.round(height / 5)),
              height,
              backgroundColor: color,
              transform: [{ scaleY: active ? 0.6 : 0.3 }],
            },
            fx.barRound,
            active &&
              !calm &&
              loop(bar, 380 + ((i * 170) % 360), {
                animationDirection: 'alternate',
                animationDelay: -i * 120,
              }),
          ]}
        />
      ))}
    </View>
  );
}

/** Gentle vertical bob for icons and illustrations. */
export function Float({
  children,
  duration = 2600,
  style,
}: {
  children: React.ReactNode;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const calm = useCalm();
  return (
    <Animated.View
      style={[
        style,
        !calm && loop(float, duration, { animationDirection: 'alternate' }),
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Rhythmic scale pulse for calls to action. */
export function Beat({
  children,
  style,
  duration = 1600,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  duration?: number;
}) {
  const calm = useCalm();
  return (
    <Animated.View style={[style, !calm && loop(beat, duration)]}>
      {children}
    </Animated.View>
  );
}

/** A diagonal light sweep across premium surfaces. Parent must clip. */
export function Sheen({ duration = 3600 }: { duration?: number }) {
  const calm = useCalm();
  if (calm) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        fx.sheen,
        loop(sweep, duration, { animationTimingFunction: 'ease-in-out' }),
      ]}
    />
  );
}

/** Placeholder block that breathes while content loads. */
export function Skeleton({
  width = '100%',
  height = 16,
  round = radius.sm,
  style,
}: {
  width?: ViewStyle['width'];
  height?: number;
  round?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const calm = useCalm();
  return (
    <Animated.View
      style={[
        { width, height, borderRadius: round, backgroundColor: palette.glassHi },
        !calm && loop(breathe, 900, { animationDirection: 'alternate' }),
        style,
      ]}
    />
  );
}

/** Tween a number towards its latest value (for balances and scores). */
export function useCountUp(value: number, duration = 700) {
  const calm = useCalm();
  const [shown, set] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (calm || from.current === value) {
      from.current = value;
      set(value);
      return;
    }
    const start = Date.now(),
      a = from.current;
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      set(Math.round(a + (value - a) * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
      else from.current = value;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration, calm]);
  return shown;
}

/** Animated width bar for levels, PK battles and progress. */
export function Meter({
  value,
  fill = gradient.brand,
  height = 8,
  track = palette.glassHi,
}: {
  value: number;
  fill?: string;
  height?: number;
  track?: string;
}) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(Math.max(0, Math.min(1, value)), {
      duration: 900,
      easing: Easing.out(Easing.cubic),
    });
  }, [value, progress]);
  const anim = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  return (
    <View style={[fx.track, { height, borderRadius: height, backgroundImage: track.startsWith('linear') ? track : undefined, backgroundColor: track.startsWith('linear') ? undefined : track }]}>
      <Animated.View
        style={[
          { height, borderRadius: height, backgroundImage: fill },
          anim,
        ]}
      />
    </View>
  );
}

/**
 * Bottom sheet over a dimmed backdrop. Slides with a spring, closes by
 * tapping outside, pressing back or dragging the handle down.
 */
export function Sheet({
  open,
  close,
  title,
  children,
  tall = false,
}: {
  open: boolean;
  close: () => void;
  title?: string;
  children: React.ReactNode;
  tall?: boolean;
}) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [mounted, mount] = useState(open);
  const offset = useSharedValue(height);
  const shade = useSharedValue(0);
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (open) {
      mount(true);
      offset.value = withSpring(0, { damping: 22, stiffness: 210, mass: 0.8 });
      shade.value = withTiming(1, { duration: motion.base });
      return;
    }
    offset.value = withTiming(height, { duration: motion.base });
    shade.value = withTiming(0, { duration: motion.base });
    const timer = setTimeout(() => mount(false), motion.base + 20);
    return () => clearTimeout(timer);
  }, [open, height, offset, shade]);
  const drag = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy > 6,
        onPanResponderMove: (_, g) => {
          offset.value = Math.max(0, g.dy);
        },
        onPanResponderRelease: (_, g) => {
          if (g.dy > 110 || g.vy > 0.9) closeRef.current();
          else offset.value = withSpring(0, motion.spring);
        },
      }),
    [offset],
  );
  const panel = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.value }],
  }));
  const backdrop = useAnimatedStyle(() => ({ opacity: shade.value }));
  // Keep inputs in the sheet above the keyboard (works in Modal windows too).
  const keyboard = useReanimatedKeyboardAnimation();
  const basePad = Math.max(insets.bottom, 12) + 8;
  const lifted = useAnimatedStyle(() => ({
    paddingBottom: Math.max(basePad, -keyboard.height.value + 10),
  }));
  if (!mounted) return null;
  return (
    <Modal
      transparent
      visible
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      onRequestClose={close}
    >
      <Animated.View style={[StyleSheet.absoluteFill, fx.scrim, backdrop]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={StyleSheet.absoluteFill}
          onPress={close}
        />
      </Animated.View>
      <Animated.View
        style={[
          fx.sheet,
          {
            maxHeight: height * (tall ? 0.92 : 0.82),
            paddingBottom: Math.max(insets.bottom, 12) + 8,
          },
          tall && { minHeight: height * 0.6 },
          panel,
          lifted,
        ]}
      >
        <View {...drag.panHandlers} style={fx.grab}>
          <View style={fx.handle} />
          {!!title && (
            <View style={fx.sheetHead}>
              <Text style={[type.heading, fx.ink]} numberOfLines={1}>
                {title}
              </Text>
              <Press
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={close}
                style={fx.close}
              >
                <Icon name="x" size={18} color={palette.text} />
              </Press>
            </View>
          )}
        </View>
        {children}
      </Animated.View>
    </Modal>
  );
}

/** Close a full-screen layer with the Android back button. */
export function useBack(active: boolean, handler: () => void) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      ref.current();
      return true;
    });
    return () => sub.remove();
  }, [active]);
}

/** Renders queued toasts. Mount once near the root. */
export function Toasts() {
  const items = useToasts(t => t.items);
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={[fx.toasts, { top: insets.top + 10 }]}
    >
      {items.map(t => (
        <Animated.View
          key={t.id}
          entering={FadeInUp.springify().damping(16)}
          exiting={FadeOutUp.duration(motion.base)}
          layout={LinearTransition}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
          style={[
            fx.toast,
            {
              borderColor:
                t.kind === 'error'
                  ? hexAlpha(palette.red, 0.6)
                  : t.kind === 'success'
                  ? hexAlpha(palette.mint, 0.6)
                  : palette.lineHi,
            },
          ]}
        >
          <View
            style={[
              fx.toastIcon,
              {
                backgroundImage:
                  t.kind === 'error'
                    ? gradient.danger
                    : t.kind === 'success'
                    ? gradient.live
                    : gradient.brand,
              },
            ]}
          >
            <Icon
              name={
                t.kind === 'error'
                  ? 'circle-alert'
                  : t.kind === 'success'
                  ? 'check'
                  : 'info'
              }
              size={16}
              color="white"
            />
          </View>
          <Text style={fx.toastText}>{t.text}</Text>
        </Animated.View>
      ))}
    </View>
  );
}

export { FadeIn, FadeOut, FadeInDown, FadeInUp, LinearTransition };
export const AnimatedView = Animated.View;

const fx = StyleSheet.create({
  night: { backgroundImage: gradient.night, overflow: 'hidden' },
  abs: { position: 'absolute' },
  ring: { position: 'absolute', borderWidth: 2 },
  still: { opacity: 0.6 },
  barRound: { borderRadius: 2 },
  track: { overflow: 'hidden' },
  centerAbs: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eq: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sheen: {
    position: 'absolute',
    top: -40,
    bottom: -40,
    width: 70,
    backgroundImage:
      'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.22) 50%, rgba(255,255,255,0) 100%)',
  },
  scrim: { backgroundColor: palette.scrim },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#150A30',
    backgroundImage:
      'linear-gradient(180deg, #22104A 0%, #150A30 30%, #0B0518 100%)',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: palette.lineHi,
    boxShadow: '0px -20px 50px rgba(0,0,0,0.5)',
    paddingHorizontal: 18,
  },
  grab: { paddingTop: 10, paddingBottom: 6, gap: 10 },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: palette.lineHi,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingBottom: 6,
  },
  ink: { color: palette.ink, flexShrink: 1 },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.glassHi,
  },
  toasts: {
    position: 'absolute',
    left: 14,
    right: 14,
    gap: 8,
    zIndex: 100,
    elevation: 100,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    backgroundColor: 'rgba(22,16,57,0.96)',
    boxShadow: '0px 12px 30px rgba(0,0,0,0.45)',
  },
  toastIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastText: { color: palette.ink, fontSize: 14, flex: 1, lineHeight: 19 },
});
