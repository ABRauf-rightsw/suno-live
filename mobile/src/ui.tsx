import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Text,
  Pressable,
  TextInput,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TextInputProps,
  View,
  useWindowDimensions,
  Image,
  StyleProp,
  ViewStyle,
  Modal,
  TextStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Config from 'react-native-config';
import { run, Person, explain } from './core';
import { Icon, Headphones, Glyph, LogoMark } from './Art';
import { layout, gap, grid } from './layout';
import {
  avatarFill,
  bevel,
  display,
  glow,
  gradient,
  hexAlpha,
  lift,
  motion,
  palette,
  radius,
  tiers,
  type,
} from './theme';
import {
  Aurora,
  Float,
  Halo,
  Press,
  Ripple,
  Rise,
  Sheen,
  Skeleton,
  useBack,
  useCalm,
} from './fx';

export const colors = {
  base: palette.night,
  panel: palette.dusk,
  ink: palette.ink,
  soft: palette.soft,
  accent: palette.iris,
  pink: palette.rose,
  mint: palette.mint,
  gold: palette.gold,
  line: palette.line,
};

export const s = StyleSheet.create({
  hidden: { display: 'none' },
  base: { flex: 1 },
  night: { flex: 1, backgroundColor: palette.night },
  page: {
    width: '100%',
    alignSelf: 'center',
    paddingTop: 10,
    paddingBottom: 120,
    gap: 18,
  },
  narrow: { maxWidth: 560 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  grow: { flex: 1, minWidth: 0, gap: 3 },
  stack: { gap: 12 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 14,
    padding: 24,
  },
  hero: { ...type.hero, color: palette.ink, flexShrink: 1 },
  title: { ...type.title, color: palette.ink, flexShrink: 1 },
  heading: { ...type.heading, color: palette.ink, flexShrink: 1 },
  body: { fontSize: 15, lineHeight: 21, color: palette.text, flexShrink: 1 },
  muted: { fontSize: 13.5, lineHeight: 19, color: palette.soft, flexShrink: 1 },
  small: { fontSize: 12, color: palette.soft, flexShrink: 1 },
  gold: {
    ...display('bold'),
    color: palette.gold,
    fontSize: 13,
    letterSpacing: 0.3,
    flexShrink: 1,
  },
  accent: { ...display('semi'), color: palette.iris, flexShrink: 1 },
  kicker: { ...type.caption, color: 'rgba(255,255,255,0.78)', flexShrink: 1 },
  label: { ...type.label, color: palette.ink, flexShrink: 1 },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: 'rgba(26,12,50,0.62)',
    backgroundImage: gradient.glass,
    padding: 16,
    gap: 12,
    overflow: 'hidden',
    boxShadow: lift,
  },
  heroCard: {
    backgroundColor: '#8A2BD9',
    backgroundImage: gradient.hero,
    borderColor: 'rgba(255,255,255,0.22)',
    boxShadow: glow(palette.violet, 0.45, 30),
  },
  goldCard: {
    backgroundColor: '#3A2610',
    backgroundImage:
      'linear-gradient(135deg, rgba(255,194,77,0.30) 0%, rgba(226,133,42,0.12) 55%, rgba(26,12,50,0.6) 100%)',
    borderColor: hexAlpha(palette.amber, 0.45),
  },
  outline: { backgroundImage: undefined, backgroundColor: 'transparent' },
  input: {
    backgroundColor: 'rgba(255,255,255,0.055)',
    borderColor: palette.line,
    borderWidth: 1,
    minHeight: 54,
    borderRadius: radius.md,
    paddingHorizontal: 15,
    justifyContent: 'center',
  },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  focus: {
    borderColor: hexAlpha(palette.iris, 0.9),
    backgroundColor: 'rgba(154,77,255,0.12)',
    boxShadow: glow(palette.violet, 0.35, 18),
  },
  editor: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    paddingVertical: 13,
    paddingHorizontal: 0,
    color: palette.ink,
  },
  eye: { minWidth: 44, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', paddingVertical: 26, gap: 10 },
  divider: { height: 1, backgroundColor: palette.line, alignSelf: 'stretch' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap },
  slot: { maxWidth: '100%' },
  pill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: palette.glassHi,
    color: palette.iris,
    fontSize: 12,
    flexShrink: 1,
    ...display('semi'),
  },
});

type Kids = { children: React.ReactNode };

/** Scrollable screen body. The aurora is drawn once behind the tab navigator. */
export function Page({
  children,
  refresh,
  narrow = false,
  bottom = 120,
  scroll = true,
}: {
  refresh?: () => unknown;
  narrow?: boolean;
  bottom?: number;
  scroll?: boolean;
} & Kids) {
  const [busy, setBusy] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const { gutter, maxContent } = layout(width, fontScale);
  const content = [
    s.page,
    { paddingHorizontal: gutter, maxWidth: maxContent, paddingBottom: bottom },
    narrow && s.narrow,
  ];
  return (
    <View style={s.base}>
      {scroll ? (
        // Scrolls the focused field above the keyboard, also with edge-to-edge on Android 15+.
        <KeyboardAwareScrollView
          bottomOffset={28}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={content}
          refreshControl={
            refresh ? (
              <RefreshControl
                refreshing={busy}
                colors={[palette.violet, palette.magenta]}
                progressBackgroundColor={palette.dusk}
                tintColor={palette.iris}
                onRefresh={async () => {
                  setBusy(true);
                  try {
                    await refresh();
                  } finally {
                    setBusy(false);
                  }
                }}
              />
            ) : undefined
          }
        >
          {children}
        </KeyboardAwareScrollView>
      ) : (
        <View style={[content, s.base]}>{children}</View>
      )}
    </View>
  );
}

/** Full-screen layer that slides over the tabs, with its own aurora. */
export function Panel({
  open,
  close,
  title,
  kicker,
  children,
  tint,
  right,
}: {
  open: boolean;
  close: () => void;
  title: string;
  kicker?: string;
  tint?: 'brand' | 'gold' | 'live' | 'room';
  right?: React.ReactNode;
} & Kids) {
  useBack(open, close);
  return (
    <Modal
      visible={open}
      animationType="slide"
      onRequestClose={close}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={s.night}>
        <Aurora tint={tint} />
        <SafeAreaView style={s.base}>
          <View style={ui.panelHead}>
            <IconBtn icon="chevron-left" label="Back" on={close} />
            <View style={s.grow}>
              {!!kicker && <Text style={s.kicker}>{kicker}</Text>}
              <Text style={s.heading} numberOfLines={1}>
                {title}
              </Text>
            </View>
            {right}
          </View>
          <Page bottom={48}>{children}</Page>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

export function Header({
  title,
  kicker,
  subtitle,
  right,
}: {
  title: string;
  kicker?: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <Rise from="fade">
      <View style={s.between}>
        <View style={s.grow}>
          {!!kicker && <Text style={[s.kicker, ui.kick]}>{kicker}</Text>}
          <Text style={s.title}>{title}</Text>
          {!!subtitle && <Text style={s.muted}>{subtitle}</Text>}
        </View>
        {!!right && <View style={s.inline}>{right}</View>}
      </View>
    </Rise>
  );
}

export function Card({
  children,
  style,
  variant = 'glass',
  sheen = false,
}: {
  style?: StyleProp<ViewStyle>;
  variant?: 'glass' | 'hero' | 'gold' | 'outline';
  sheen?: boolean;
} & Kids) {
  return (
    <View
      style={[
        s.card,
        variant === 'hero' && s.heroCard,
        variant === 'gold' && s.goldCard,
        variant === 'outline' && s.outline,
        style,
      ]}
    >
      {sheen && <Sheen />}
      {children}
    </View>
  );
}

type Tone = 'brand' | 'gold' | 'danger' | 'live' | 'glass' | 'light';
const toneFill: Record<Tone, string | undefined> = {
  brand: gradient.brand,
  gold: gradient.gold,
  danger: gradient.danger,
  live: gradient.live,
  glass: undefined,
  light: undefined,
};
const toneGlow: Record<Tone, string | undefined> = {
  brand: glow(palette.violet, 0.5),
  gold: glow(palette.amber, 0.45),
  danger: glow(palette.red, 0.45),
  live: glow(palette.mint, 0.4),
  glass: undefined,
  light: glow('#FFFFFF', 0.2),
};

export function Btn({
  label,
  on,
  quiet = false,
  icon,
  compact = false,
  tone,
  size = 'md',
  full = false,
  disabled = false,
}: {
  label: string;
  on: () => unknown;
  quiet?: boolean;
  icon?: Glyph;
  compact?: boolean;
  tone?: Tone;
  size?: 'sm' | 'md' | 'lg';
  full?: boolean;
  disabled?: boolean;
}) {
  const [busy, set] = useState(false);
  const t: Tone = tone || (quiet ? 'glass' : 'brand');
  const solid = t !== 'glass' && t !== 'light';
  const ink = t === 'gold' ? '#3B2200' : t === 'light' ? '#2C1470' : 'white';
  const height = size === 'lg' ? 58 : size === 'sm' ? 40 : 50;
  return (
    <Press
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: busy || disabled }}
      accessibilityLabel={label}
      disabled={busy || disabled}
      scale={0.96}
      style={[
        ui.btn,
        size === 'sm' ? ui.btnSm : size === 'lg' ? ui.btnLg : ui.btnMd,
        { minHeight: Math.max(44, height) },
        solid
          ? { backgroundImage: toneFill[t], boxShadow: toneGlow[t] }
          : t === 'light'
          ? ui.light
          : ui.glassBtn,
        full && ui.full,
        disabled && ui.disabled,
      ]}
      onPress={async () => {
        set(true);
        try {
          await run(async () => on());
        } finally {
          set(false);
        }
      }}
    >
      {solid && <View pointerEvents="none" style={ui.btnGloss} />}
      {busy ? (
        <ActivityIndicator color={ink} />
      ) : (
        <>
          {icon && (
            <Icon
              name={icon}
              color={solid || t === 'light' ? ink : palette.text}
              size={size === 'sm' ? 16 : 19}
              stroke={2.1}
            />
          )}
          <Text
            numberOfLines={compact ? 1 : undefined}
            maxFontSizeMultiplier={1.4}
            style={[
              ui.btnText,
              size === 'sm' && ui.btnSmall,
              size === 'lg' && ui.btnLarge,
              { color: solid || t === 'light' ? ink : palette.text },
            ]}
          >
            {label}
          </Text>
        </>
      )}
    </Press>
  );
}

export function IconBtn({
  icon,
  on,
  label,
  tone = 'glass',
  size = 44,
  badge,
  color,
  active,
}: {
  icon: Glyph;
  on: () => unknown;
  label: string;
  tone?: Tone;
  size?: number;
  badge?: number | boolean;
  color?: string;
  active?: boolean;
}) {
  const solid = tone !== 'glass' && tone !== 'light';
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={active !== undefined ? { selected: active } : undefined}
      hitSlop={6}
      onPress={() => run(async () => on())}
      scale={0.9}
      style={[
        ui.iconBtn,
        { width: size, height: size, borderRadius: size / 2 },
        solid
          ? { backgroundImage: toneFill[tone], boxShadow: toneGlow[tone] }
          : tone === 'light'
          ? ui.light
          : ui.glassBtn,
        active && ui.activeIcon,
      ]}
    >
      <Icon
        name={icon}
        size={Math.round(size * 0.44)}
        color={color || (tone === 'gold' ? '#3B2200' : solid ? 'white' : palette.text)}
        stroke={2.1}
      />
      {!!badge && (
        <View style={ui.dot}>
          {typeof badge === 'number' && (
            <Text style={ui.dotText}>{badge > 99 ? '99+' : badge}</Text>
          )}
        </View>
      )}
    </Press>
  );
}

export function Chip({
  label,
  active = false,
  on,
  icon,
  emoji,
}: {
  label: string;
  active?: boolean;
  on: () => unknown;
  icon?: Glyph;
  emoji?: string;
}) {
  return (
    <Press
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPress={() => run(async () => on())}
      style={[ui.chip, active ? ui.chipOn : ui.chipOff]}
    >
      {!!emoji && <Text style={ui.emoji}>{emoji}</Text>}
      {icon && (
        <Icon
          name={icon}
          size={15}
          color={active ? 'white' : palette.soft}
          stroke={2.2}
        />
      )}
      <Text
        numberOfLines={1}
        style={[ui.chipText, active ? ui.chipInkOn : ui.chipInk]}
      >
        {label}
      </Text>
    </Press>
  );
}

/** Horizontal rail of chips or cards. */
export function Rail({
  children,
  pad,
}: {
  pad?: number;
} & Kids) {
  const { width, fontScale } = useWindowDimensions();
  const gutter = pad ?? layout(width, fontScale).gutter;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -gutter }}
      contentContainerStyle={[ui.rail, { paddingHorizontal: gutter }]}
    >
      {children}
    </ScrollView>
  );
}

/** Tabs with a sliding gradient indicator. */
export function Segmented({
  items,
  value,
  change,
}: {
  items: readonly (readonly [string, string])[];
  value: string;
  change: (key: string) => void;
}) {
  const [width, measure] = useState(0);
  const index = Math.max(
    0,
    items.findIndex(([k]) => k === value),
  );
  const slot = width ? (width - 8) / items.length : 0;
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withSpring(index * slot, motion.spring);
  }, [index, slot, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View
      style={ui.segment}
      onLayout={e => measure(e.nativeEvent.layout.width)}
      accessibilityRole="tablist"
    >
      {!!slot && (
        <Animated.View style={[ui.segmentPill, { width: slot }, pill]} />
      )}
      {items.map(([key, label]) => (
        <Pressable
          key={key}
          accessibilityRole="tab"
          accessibilityState={{ selected: key === value }}
          accessibilityLabel={label}
          style={ui.segmentItem}
          onPress={() => change(key)}
        >
          <Text
            numberOfLines={1}
            style={[ui.segmentText, key === value && ui.segmentOn]}
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Field({
  icon,
  secureTextEntry,
  onFocus,
  onBlur,
  right,
  ...p
}: TextInputProps & { icon?: Glyph; right?: React.ReactNode }) {
  const [focused, focus] = useState(false),
    [shown, show] = useState(false);
  const glyph = icon || (secureTextEntry ? 'lock-keyhole' : undefined);
  return (
    <View style={[s.input, s.field, focused && s.focus]}>
      {glyph && (
        <Icon
          name={glyph}
          color={focused ? palette.iris : palette.soft}
          size={19}
        />
      )}
      <TextInput
        accessibilityLabel={p.placeholder}
        autoCapitalize="none"
        placeholderTextColor={palette.faint}
        selectionColor={palette.iris}
        cursorColor={palette.iris}
        {...p}
        secureTextEntry={secureTextEntry && !shown}
        style={[s.editor, p.multiline && ui.multi, p.style]}
        onFocus={e => {
          focus(true);
          onFocus?.(e);
        }}
        onBlur={e => {
          focus(false);
          onBlur?.(e);
        }}
      />
      {secureTextEntry && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={shown ? 'Hide password' : 'Show password'}
          style={s.eye}
          onPress={() => show(!shown)}
        >
          <Icon name={shown ? 'eye-off' : 'eye'} size={19} color={palette.soft} />
        </Pressable>
      )}
      {right}
    </View>
  );
}

export function Title({ children }: Kids) {
  return <Text style={s.title}>{children}</Text>;
}
export function Info({ children }: Kids) {
  return <Text style={s.muted}>{children}</Text>;
}

export function Brand({ size = 40, tag }: { size?: number; tag?: boolean }) {
  return (
    <View style={s.inline}>
      <View style={{ boxShadow: glow(palette.magenta, 0.5, 18), borderRadius: size * 0.3 }}>
        <LogoMark size={size} />
      </View>
      <View>
        <Text style={[ui.word, { fontSize: size * 0.6 }]}>
          Suno<Text style={ui.wordLive}> Live</Text>
        </Text>
        {tag && <Text style={s.kicker}>VOICE · PARTY · LIVE</Text>}
      </View>
    </View>
  );
}

export function Banner({
  tag,
  title,
  children,
  art,
}: {
  tag: string;
  title: string;
  children?: React.ReactNode;
  art?: React.ReactNode;
}) {
  const { width, fontScale } = useWindowDimensions();
  const [available, measure] = useState(0);
  const inline = layout(Math.min(width, available + 40), fontScale).heroInline;
  return (
    <View
      onLayout={event => measure(event.nativeEvent.layout.width)}
      style={[s.card, s.heroCard, inline && s.inline, ui.banner]}
    >
      <Sheen duration={5200} />
      <View style={inline ? s.grow : s.stack}>
        <Text style={s.kicker}>{tag}</Text>
        <Text style={[s.title, ui.bannerTitle]}>{title}</Text>
        {children}
      </View>
      {inline && (
        <Float>
          {art || (
            <Headphones size={Math.min(140, Math.round(available * 0.3))} />
          )}
        </Float>
      )}
    </View>
  );
}

export function Section({
  title,
  action,
  on,
  icon,
  children,
}: {
  title: string;
  action?: string;
  on?: () => unknown;
  icon?: Glyph;
} & Kids) {
  return (
    <View style={s.stack}>
      <View style={s.between}>
        <View style={s.inline}>
          {icon && <Icon name={icon} size={18} color={palette.gold} stroke={2.2} />}
          <Text style={s.heading}>{title}</Text>
        </View>
        {!!action && on && (
          <Pressable
            accessibilityRole="button"
            hitSlop={10}
            onPress={() => run(async () => on())}
            style={s.inline}
          >
            <Text style={ui.link}>{action}</Text>
            <Icon name="chevron-right" size={16} color={palette.iris} />
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

export function Badge({
  label,
  tone = 'glass',
  icon,
}: {
  label: string;
  tone?: Tone | 'svip';
  icon?: Glyph;
}) {
  const fill =
    tone === 'svip'
      ? gradient.svip
      : tone === 'glass' || tone === 'light'
      ? undefined
      : toneFill[tone];
  const ink = tone === 'gold' ? '#3B2200' : 'white';
  return (
    <View
      style={[
        ui.badge,
        fill ? { backgroundImage: fill } : { backgroundColor: palette.glassHi },
      ]}
    >
      {icon && <Icon name={icon} size={11} color={ink} stroke={2.6} />}
      <Text style={[ui.badgeText, { color: ink }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function TierBadge({ tier }: { tier?: string }) {
  if (tier !== 'VIP' && tier !== 'SVIP') return null;
  return (
    <Badge
      label={tier}
      tone={tier === 'SVIP' ? 'svip' : 'gold'}
      icon="crown"
    />
  );
}

export function avatarUri(path?: string) {
  return path
    ? Config.API_BASE_URL?.replace('/api/v1', '/storage/') + path
    : undefined;
}

/**
 * Portrait with prestige frames: VIP gets a rotating gold halo, SVIP an
 * aurora halo; speaking adds mint ripples.
 */
export function Avatar({
  person,
  size = 48,
  speaking = false,
  frame = true,
  badge = true,
}: {
  person: Person;
  size?: number;
  speaking?: boolean;
  frame?: boolean;
  badge?: boolean;
}) {
  const tier = person.tier && tiers[person.tier];
  const ring = Math.max(2, Math.round(size * 0.06));
  const framed = frame && !!tier;
  const outer = size + (framed ? ring * 2 + 2 : 0);
  const initial = Array.from(person.name.trim())[0]?.toUpperCase() || '?';
  return (
    <View
      style={[ui.portrait, { width: outer, height: outer }]}
      accessibilityLabel={person.name}
    >
      <Ripple size={outer} active={speaking} rings={2} />
      {framed && (
        <>
          <Halo size={outer} fill={tier!.gradient} speed={person.tier === 'SVIP' ? 3800 : 6500} />
          <View
            style={{
              ...ui.abs,
              width: size + 2,
              height: size + 2,
              borderRadius: (size + 2) / 2,
              backgroundColor: palette.night,
            }}
          />
        </>
      )}
      {person.avatar ? (
        <Image
          style={[
            ui.avatar,
            { width: size, height: size, borderRadius: size / 2 },
            speaking && ui.speaking,
          ]}
          source={{ uri: avatarUri(person.avatar) }}
        />
      ) : (
        <View
          style={[
            ui.avatar,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundImage: avatarFill(person.suno_id || person.id),
            },
            speaking && ui.speaking,
          ]}
        >
          <Text
            maxFontSizeMultiplier={1.2}
            style={[ui.initial, { fontSize: size * 0.42 }]}
          >
            {initial}
          </Text>
        </View>
      )}
      {badge && framed && size >= 34 && (
        <View
          style={[
            ui.crown,
            {
              backgroundImage: tier!.gradient,
              width: Math.max(16, size * 0.32),
              height: Math.max(16, size * 0.32),
              borderRadius: size,
            },
          ]}
        >
          <Icon
            name="crown"
            size={Math.max(10, size * 0.18)}
            color={person.tier === 'VIP' ? '#3B2200' : 'white'}
            stroke={2.6}
          />
        </View>
      )}
      {badge && !!person.is_host && size >= 34 && (
        <View style={[ui.host, { width: Math.max(15, size * 0.3), height: Math.max(15, size * 0.3) }]}>
          <Icon name="check" size={Math.max(9, size * 0.17)} color="white" stroke={3} />
        </View>
      )}
    </View>
  );
}

/** Overlapping avatars, e.g. people in a room. */
export function Faces({
  people,
  size = 24,
  max = 3,
}: {
  people: Person[];
  size?: number;
  max?: number;
}) {
  return (
    <View style={s.inline}>
      <View style={ui.faces}>
        {people.slice(0, max).map((p, i) => (
          <View
            key={p.id}
            style={[ui.face, i > 0 && { marginLeft: -size * 0.35 }, { borderRadius: size }]}
          >
            <Avatar person={p} size={size} frame={false} badge={false} />
          </View>
        ))}
      </View>
    </View>
  );
}

export function Row({
  icon,
  title,
  subtitle,
  right,
  on,
  tone = palette.iris,
  lead,
  danger,
}: {
  icon?: Glyph;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  on?: () => unknown;
  tone?: string;
  lead?: React.ReactNode;
  danger?: boolean;
}) {
  const body = (
    <>
      {lead ||
        (icon && (
          <View
            style={[
              ui.rowIcon,
              {
                backgroundColor: hexAlpha(danger ? palette.red : tone, 0.16),
                borderColor: hexAlpha(danger ? palette.red : tone, 0.35),
              },
            ]}
          >
            <Icon name={icon} size={19} color={danger ? palette.red : tone} stroke={2.1} />
          </View>
        ))}
      <View style={s.grow}>
        <Text style={[s.label, danger && { color: palette.red }]} numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={s.small} numberOfLines={2}>
            {subtitle}
          </Text>
        )}
      </View>
      {right}
      {on && !right && <Icon name="chevron-right" size={18} color={palette.faint} />}
    </>
  );
  return on ? (
    <Press
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={() => run(async () => on())}
      scale={0.98}
      style={ui.row}
    >
      {body}
    </Press>
  ) : (
    <View style={ui.row}>{body}</View>
  );
}

export function Stat({
  label,
  value,
  icon,
  tone = palette.iris,
}: {
  label: string;
  value: string | number;
  icon?: Glyph;
  tone?: string;
}) {
  return (
    <View style={ui.stat}>
      {icon && <Icon name={icon} size={16} color={tone} stroke={2.2} />}
      <Text style={[ui.statValue]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={s.small} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Friendly placeholder with a glowing icon orb. */
export function Empty({
  icon,
  title,
  body,
  action,
  on,
}: {
  icon: Glyph;
  title: string;
  body?: string;
  action?: string;
  on?: () => unknown;
}) {
  return (
    <Rise>
      <Card style={s.empty}>
        <Float>
          <View style={ui.orb}>
            <Icon name={icon} size={30} color="white" stroke={2} />
          </View>
        </Float>
        <Text style={[s.heading, ui.center]}>{title}</Text>
        {!!body && <Text style={[s.muted, ui.center]}>{body}</Text>}
        {!!action && on && <Btn quiet icon="sparkles" label={action} on={on} />}
      </Card>
    </Rise>
  );
}

export function Problem({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => unknown;
}) {
  return (
    <Card style={s.empty}>
      <View style={[ui.orb, ui.orbDanger]}>
        <Icon name="wifi-off" size={28} color="white" />
      </View>
      <Text style={[s.heading, ui.center]}>Something went wrong</Text>
      <Text style={[s.muted, ui.center]}>{explain(error)}</Text>
      {retry && <Btn quiet icon="refresh-cw" label="Try again" on={retry} />}
    </Card>
  );
}

/** Skeleton stand-ins shaped like cards. */
export function Loading({ rows = 3, tall = false }: { rows?: number; tall?: boolean }) {
  return (
    <View style={s.stack} accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: rows }, (_, i) => (
        <Card key={i}>
          {tall && <Skeleton height={120} round={radius.md} />}
          <View style={s.inline}>
            <Skeleton width={44} height={44} round={22} />
            <View style={s.grow}>
              <Skeleton width="60%" height={14} />
              <Skeleton width="40%" height={11} />
            </View>
          </View>
        </Card>
      ))}
    </View>
  );
}

export function Grid({
  children,
  min = 292,
  max = 3,
}: { min?: number; max?: number } & Kids) {
  const [width, measure] = useState(0);
  const { fontScale } = useWindowDimensions();
  const { item } = grid(width, min, max, fontScale);
  if (!React.Children.toArray(children).length) return null;
  return (
    <View style={s.grid} onLayout={e => measure(e.nativeEvent.layout.width)}>
      {React.Children.map(children, c =>
        c ? <View style={[s.slot, { width: item || '100%' }]}>{c}</View> : null,
      )}
    </View>
  );
}

export function Fold({
  icon,
  title,
  children,
}: { title: string; icon: Glyph } & Kids) {
  const [open, set] = useState(false);
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.value = withTiming(open ? 1 : 0, { duration: motion.base });
  }, [open, turn]);
  const chevron = useAnimatedStyle(() => ({
    transform: [{ rotate: `${turn.value * 90}deg` }],
  }));
  return (
    <Card style={ui.fold}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={ui.foldHead}
        onPress={() => set(!open)}
      >
        <View style={[ui.rowIcon, ui.foldIcon]}>
          <Icon name={icon} size={18} color={palette.iris} />
        </View>
        <View style={s.grow}>
          <Text style={s.label}>{title}</Text>
        </View>
        <Animated.View style={chevron}>
          <Icon name="chevron-right" color={palette.soft} />
        </Animated.View>
      </Pressable>
      {open && <Rise style={[s.stack, ui.foldBody]}>{children}</Rise>}
    </Card>
  );
}

export function Pager({
  page,
  last,
  go,
}: {
  page: number;
  last?: number;
  go: (n: number) => void;
}) {
  if (page === 1 && (!last || last <= 1)) return null;
  return (
    <View style={[s.between, ui.pager]}>
      <IconBtn
        icon="chevron-left"
        label="Previous page"
        on={() => page > 1 && go(page - 1)}
      />
      <Text style={s.label}>
        {'Page ' + page + (last ? ' of ' + last : '')}
      </Text>
      <IconBtn
        icon="chevron-right"
        label="Next page"
        tone={(last || 0) > page ? 'brand' : 'glass'}
        on={() => (last || 0) > page && go(page + 1)}
      />
    </View>
  );
}

export function Divider() {
  return <View style={s.divider} />;
}

/** Big tappable number used on wallet cards. */
export function Amount({
  value,
  style,
}: {
  value: string;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Text style={[ui.amount, style]} numberOfLines={1} adjustsFontSizeToFit>
      {value}
    </Text>
  );
}

export function useCalmMotion() {
  return useCalm();
}

const ui = StyleSheet.create({
  kick: { color: palette.iris },
  panelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  btn: {
    maxWidth: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  btnGloss: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: '50%',
    backgroundImage:
      'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 100%)',
  },
  glassBtn: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderColor: palette.line,
    borderWidth: 1,
  },
  light: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
  full: { alignSelf: 'stretch' },
  disabled: { opacity: 0.45 },
  btnSm: { paddingHorizontal: 14, borderRadius: radius.md },
  btnMd: { paddingHorizontal: 18, borderRadius: radius.md },
  btnLg: { paddingHorizontal: 24, borderRadius: radius.lg },
  chipInk: { color: palette.text },
  chipInkOn: { color: 'white' },
  portrait: { alignItems: 'center', justifyContent: 'center' },
  abs: { position: 'absolute' },
  btnText: { ...type.label, textAlign: 'center', flexShrink: 1 },
  btnSmall: { fontSize: 13.5 },
  btnLarge: { fontSize: 17 },
  iconBtn: { alignItems: 'center', justifyContent: 'center' },
  activeIcon: {
    borderColor: hexAlpha(palette.iris, 0.9),
    backgroundColor: 'rgba(154,77,255,0.25)',
  },
  dot: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundImage: gradient.danger,
    borderWidth: 2,
    borderColor: palette.night,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotText: { color: 'white', fontSize: 9.5, ...display('bold') },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 15,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  chipOn: {
    backgroundImage: gradient.brand,
    borderColor: 'rgba(255,255,255,0.25)',
    boxShadow: glow(palette.violet, 0.4, 16),
  },
  chipOff: { backgroundColor: palette.glass, borderColor: palette.line },
  chipText: { fontSize: 13.5, ...display('semi') },
  emoji: { fontSize: 15 },
  rail: { gap: 9, paddingVertical: 2 },
  segment: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.pill,
    backgroundColor: palette.glass,
    borderWidth: 1,
    borderColor: palette.line,
  },
  segmentPill: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: radius.pill,
    backgroundImage: gradient.brand,
    boxShadow: glow(palette.violet, 0.45, 14),
  },
  segmentItem: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  segmentText: { color: palette.soft, fontSize: 13.5, ...display('semi') },
  segmentOn: { color: 'white' },
  multi: { minHeight: 80, textAlignVertical: 'top' },
  word: { color: palette.ink, letterSpacing: -0.8, ...display('black') },
  wordLive: { color: palette.rose },
  banner: { minHeight: 150, padding: 20 },
  bannerTitle: { fontSize: 28, lineHeight: 33 },
  link: { color: palette.iris, fontSize: 13.5, ...display('semi') },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  badgeText: { fontSize: 10.5, letterSpacing: 0.4, ...display('black') },
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.plum,
    boxShadow: bevel,
  },
  speaking: { borderWidth: 2, borderColor: palette.mint },
  initial: { color: 'white', ...display('black') },
  crown: {
    position: 'absolute',
    top: -2,
    right: -2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: palette.night,
  },
  host: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: gradient.live,
    borderWidth: 2,
    borderColor: palette.night,
  },
  faces: { flexDirection: 'row' },
  face: { borderWidth: 2, borderColor: palette.night },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: palette.glass,
    borderWidth: 1,
    borderColor: palette.line,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  stat: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: palette.glass,
    borderWidth: 1,
    borderColor: palette.line,
  },
  statValue: { color: palette.ink, fontSize: 20, ...type.number },
  orb: {
    width: 70,
    height: 70,
    borderRadius: 35,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: gradient.brand,
    boxShadow: glow(palette.magenta, 0.55, 26),
  },
  orbDanger: { backgroundImage: gradient.danger },
  center: { textAlign: 'center' },
  fold: { padding: 0, gap: 0 },
  foldHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 62,
    paddingHorizontal: 14,
  },
  foldIcon: {
    backgroundColor: 'rgba(154,77,255,0.16)',
    borderColor: 'rgba(154,77,255,0.35)',
  },
  foldBody: { paddingHorizontal: 14, paddingBottom: 14 },
  pager: { paddingTop: 4 },
  amount: { color: palette.ink, fontSize: 32, ...type.number },
});
