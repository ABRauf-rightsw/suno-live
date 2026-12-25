import 'react-native-get-random-values';
import React, { useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  Pressable,
  type ScrollViewInstance,
} from 'react-native';
import Animated, {
  css,
  FadeIn,
  FadeInDown,
  FadeInUp,
  SlideInLeft,
  SlideInRight,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import * as Keychain from 'react-native-keychain';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { QueryClientProvider } from '@tanstack/react-query';
import axios from 'axios';
import { Tabs } from './src/Navigation';
import { Incoming } from './src/Calls';
import { Country } from './src/Country';
import { DateField, parseDate, adultCutoff } from './src/DateField';
import { api, cache, notify, Person, session, useData, useLive, useSession } from './src/core';
import { Aurora, Equalizer, Float, Halo, Ripple, Toasts, useBack, useCalm } from './src/fx';
import { GiftArt, Headphones, Icon, LogoMark, MicArt, type Glyph } from './src/Art';
import { s, Brand, Btn, Chip, Field, Page, Problem, Segmented } from './src/ui';
import { Home, Explore, Create, Messages, Profile, Stage } from './src/social';
import { display, glow, gradient, motion, palette, type } from './src/theme';

const ONBOARDING = { service: 'suno.onboarding' };

function Splash() {
  return (
    <View style={[s.night, s.center]}>
      <Aurora dense />
      <Animated.View entering={ZoomIn.springify().damping(11).stiffness(140)} style={styles.splashMark}>
        <Halo size={176} fill={gradient.svip} speed={3200} />
        <View style={styles.splashHole} />
        <Ripple size={176} color={palette.magenta} rings={2} speed={2000} />
        <View style={styles.splashLogo}>
          <LogoMark size={112} />
        </View>
      </Animated.View>
      <Animated.Text entering={FadeInUp.delay(260).springify()} style={styles.splashWord}>
        Suno<Text style={styles.splashLive}> Live</Text>
      </Animated.Text>
      <Animated.Text entering={FadeIn.delay(520)} style={styles.splashTag}>
        VOICE · PARTY · LIVE
      </Animated.Text>
      <Animated.View entering={FadeIn.delay(700)} style={styles.splashEq}>
        <Equalizer color={palette.iris} height={20} bars={7} />
      </Animated.View>
    </View>
  );
}

const orbit = css.keyframes({ from: { transform: [{ rotate: '0deg' }] }, to: { transform: [{ rotate: '360deg' }] } });
const counter = css.keyframes({ from: { transform: [{ rotate: '0deg' }] }, to: { transform: [{ rotate: '-360deg' }] } });
const spinning = { animationName: orbit, animationDuration: 16000, animationIterationCount: 'infinite', animationTimingFunction: 'linear' } as const;
const upright = { animationName: counter, animationDuration: 16000, animationIterationCount: 'infinite', animationTimingFunction: 'linear' } as const;
const planets: { icon: Glyph; fill: string; dark?: boolean }[] = [
  { icon: 'mic-vocal', fill: gradient.brand },
  { icon: 'gift', fill: gradient.gold, dark: true },
  { icon: 'crown', fill: gradient.svip },
  { icon: 'music', fill: gradient.live },
  { icon: 'heart', fill: gradient.sunset },
];

/** Logo with icons circling it, used at the top of sign-in. */
function Orbit({ size = 190 }: { size?: number }) {
  const calm = useCalm();
  const r = (size - 24) / 2;
  return (
    <View style={[styles.orbit, { width: size, height: size }]}>
      <View style={[styles.orbitRing, { width: size - 24, height: size - 24, borderRadius: size }]} />
      <Ripple size={size * 0.52} color={palette.magenta} rings={2} speed={2400} />
      <Animated.View style={[StyleSheet.absoluteFill, !calm && spinning]}>
        {planets.map((p, i) => {
          const a = (i / planets.length) * Math.PI * 2 - Math.PI / 2;
          return (
            <Animated.View
              key={p.icon}
              style={[styles.planet, { backgroundImage: p.fill, left: size / 2 + Math.cos(a) * r - 17, top: size / 2 + Math.sin(a) * r - 17 }, !calm && upright]}
            >
              <Icon name={p.icon} size={16} color={p.dark ? '#3B2200' : 'white'} stroke={2.3} />
            </Animated.View>
          );
        })}
      </Animated.View>
      <Float duration={3400}>
        <View style={styles.authLogo}>
          <LogoMark size={86} />
        </View>
      </Float>
    </View>
  );
}

const slides = [
  {
    art: <Headphones size={220} />,
    kicker: 'LIVE VOICE ROOMS',
    title: 'Rooms that feel alive',
    body: 'Drop into live audio rooms from your country and around the world. Just tap and listen in.',
  },
  {
    art: <MicArt size={210} />,
    kicker: 'TAKE THE MIC',
    title: 'Grab a seat and speak up',
    body: 'Request a mic, chat in real time and make friends who love the same things you do.',
  },
  {
    art: <GiftArt name="Lion" size={200} />,
    kicker: 'GIFTS · PK · VIP',
    title: 'Gift, battle and shine',
    body: 'Send full-screen animated gifts, go head-to-head in PK battles and climb the leaderboard.',
  },
];

function Onboarding({ done }: { done: () => void }) {
  const { width } = useWindowDimensions();
  const ref = useRef<ScrollViewInstance>(null);
  const [index, set] = useState(0);
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withSpring(index, motion.spring);
  }, [index, x]);
  const bar = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * 26 }] }));
  const last = index === slides.length - 1;
  const go = (i: number) => {
    ref.current?.scrollTo({ x: i * width, animated: true });
    set(i);
  };
  // Back steps through the slides before leaving the app.
  useBack(index > 0, () => go(index - 1));
  return (
    <View style={s.night}>
      <Aurora dense />
      <SafeAreaView style={s.base}>
        <View style={styles.skipRow}>
          <Brand size={30} />
          {!last && (
            <Pressable accessibilityRole="button" onPress={done} hitSlop={12}>
              <Text style={styles.skip}>Skip</Text>
            </Pressable>
          )}
        </View>
        <ScrollView
          ref={ref}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={e => set(Math.round(e.nativeEvent.contentOffset.x / width))}
        >
          {slides.map((sl, i) => (
            <View key={i} style={[styles.slide, { width }]}>
              <Float duration={3000} style={styles.art}>
                <View style={styles.artGlow} />
                <Halo size={236} fill={gradient.svip} speed={7000} />
                <View style={styles.artHole} />
                {sl.art}
              </Float>
              <Text style={[s.kicker, styles.slideKicker]}>{sl.kicker}</Text>
              <Text style={[s.hero, styles.slideTitle]}>{sl.title}</Text>
              <Text style={[s.body, styles.slideBody]}>{sl.body}</Text>
            </View>
          ))}
        </ScrollView>
        <View style={styles.footer}>
          <View style={styles.dots}>
            {slides.map((_, i) => (
              <View key={i} style={styles.dot} />
            ))}
            <Animated.View style={[styles.dotOn, bar]} />
          </View>
          <Btn
            size="lg"
            full
            icon={last ? 'sparkles' : 'arrow-right'}
            label={last ? 'Get started' : 'Next'}
            on={() => (last ? done() : go(index + 1))}
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

type Mode = 'login' | 'register' | 'recover';
const firstStep = ['name', 'username', 'email', 'password', 'password_confirmation'];
const fieldIcon: Record<string, Glyph> = {
  email: 'mail',
  username: 'at-sign',
  password: 'lock-keyhole',
  password_confirmation: 'lock-keyhole',
  name: 'user-round',
};
const fieldLabel: Record<string, string> = {
  name: 'Display name',
  username: 'Username',
  email: 'Email',
  password: 'Password',
  password_confirmation: 'Confirm password',
};

function Steps({ step }: { step: number }) {
  return (
    <View style={styles.steps} accessibilityLabel={'Step ' + (step + 1) + ' of 2'}>
      {[0, 1].map(i => (
        <View key={i} style={styles.stepTrack}>
          {i <= step && <Animated.View entering={SlideInLeft.springify().damping(18)} style={styles.stepFill} />}
        </View>
      ))}
    </View>
  );
}

function Account() {
  const [mode, setMode] = useState<Mode>('login');
  const [step, setStep] = useState(0);
  const [data, change] = useState<Record<string, string>>({ country: 'PK' });
  const register = mode === 'register',
    recover = mode === 'recover';
  const set = (k: string) => (v: string) => change(d => ({ ...d, [k]: v }));
  const switchTo = (m: Mode) => {
    change(d => ({ email: d.email || '', country: d.country }));
    setStep(0);
    setMode(m);
  };
  // Back returns to the previous step or to sign-in instead of closing the app.
  useBack(mode !== 'login', () => (register && step ? setStep(0) : switchTo('login')));

  const fields = register ? (step === 0 ? firstStep : []) : recover ? ['email'] : ['email', 'password'];
  const checkFirst = () => {
    const missing = firstStep.find(f => !data[f]?.trim());
    if (missing) throw Error(fieldLabel[missing] + ' is required.');
    if (!/^\S+@\S+\.\S+$/.test(data.email)) throw Error('Enter a valid email address.');
    if (data.password.length < 10) throw Error('Use at least 10 characters for your password.');
    if (data.password !== data.password_confirmation) throw Error('The passwords don’t match.');
  };
  const submit = async () => {
    if (register && step === 0) {
      checkFirst();
      setStep(1);
      return;
    }
    if (register) {
      if (!parseDate(data.birth_date)) throw Error('Choose your birth date.');
      if (!data.gender) throw Error('Choose your gender.');
    }
    const keys = register ? [...firstStep, 'birth_date', 'gender', 'country'] : fields;
    try {
      const result = await api.post(
        'auth/' + (register ? 'register' : recover ? 'forgot' : 'login'),
        Object.fromEntries(keys.map(f => [f, data[f]])),
      );
      if (recover) {
        notify(result.data.message, 'success');
        switchTo('login');
      } else await session(result.data.token);
    } catch (e) {
      // Problems with the first page of the form send the person back to it.
      const errors = axios.isAxiosError(e) ? Object.keys(e.response?.data?.errors || {}) : [];
      if (register && errors.some(k => firstStep.includes(k))) setStep(0);
      throw e;
    }
  };

  return (
    <View style={s.night}>
      <Aurora dense />
      <SafeAreaView style={s.base}>
        <Page narrow bottom={40}>
          <Animated.View entering={FadeInDown.springify().damping(16)} style={styles.authHead}>
            <Orbit />
            <Text style={[s.hero, styles.centerText]}>
              {register ? (step ? 'Almost there' : 'Join the party') : recover ? 'Forgot password?' : 'Welcome back'}
            </Text>
            <Text style={[s.muted, styles.centerText]}>
              {register
                ? step
                  ? 'Tell us a little about you. Suno Live is for adults 18+.'
                  : 'Create your account. Use at least 10 characters for your password.'
                : recover
                ? 'Enter your email and we’ll send you a reset link.'
                : 'Sign in to jump back into live voice rooms.'}
            </Text>
          </Animated.View>
          {!recover && (
            <Segmented
              items={[
                ['login', 'Sign in'],
                ['register', 'Create account'],
              ]}
              value={mode}
              change={v => switchTo(v as Mode)}
            />
          )}
          <View style={styles.edge}>
            <Animated.View
              key={mode + step}
              entering={step ? SlideInRight.springify().damping(18) : FadeInDown.duration(380)}
              style={styles.authCard}
            >
              {register && <Steps step={step} />}
              {fields.map(f => (
                <Field
                  key={f}
                  icon={fieldIcon[f]}
                  placeholder={fieldLabel[f]}
                  secureTextEntry={f.startsWith('password')}
                  keyboardType={f === 'email' ? 'email-address' : 'default'}
                  autoCapitalize={f === 'name' ? 'words' : 'none'}
                  autoComplete={
                    f === 'email'
                      ? 'email'
                      : f === 'username'
                      ? 'username-new'
                      : f === 'name'
                      ? 'name'
                      : f.startsWith('password')
                      ? register
                        ? 'new-password'
                        : 'current-password'
                      : undefined
                  }
                  returnKeyType={f === fields[fields.length - 1] ? 'done' : 'next'}
                  value={data[f] || ''}
                  onChangeText={set(f)}
                />
              ))}
              {register && step === 1 && (
                <>
                  <Text style={s.kicker}>BIRTH DATE</Text>
                  <DateField value={data.birth_date || ''} change={set('birth_date')} max={adultCutoff()} />
                  <Text style={s.kicker}>GENDER</Text>
                  <View style={s.row}>
                    {(['Male', 'Female', 'Other'] as const).map(g => (
                      <Chip
                        key={g}
                        label={g}
                        icon={g === 'Male' ? 'user-round' : g === 'Female' ? 'heart' : 'sparkles'}
                        active={data.gender === g.toLowerCase()}
                        on={() => set('gender')(g.toLowerCase())}
                      />
                    ))}
                  </View>
                  <Text style={s.kicker}>COUNTRY</Text>
                  <Country value={data.country} select={set('country')} />
                </>
              )}
              <Btn
                size="lg"
                full
                icon={register && step ? 'sparkles' : 'arrow-right'}
                label={recover ? 'Email reset link' : register ? (step ? 'Create account' : 'Continue') : 'Sign in'}
                on={submit}
              />
              {register && step === 1 && <Btn quiet icon="chevron-left" label="Back" on={() => setStep(0)} />}
              {!register && (
                <Pressable
                  accessibilityRole="button"
                  style={styles.forgot}
                  onPress={() => switchTo(recover ? 'login' : 'recover')}
                >
                  <Text style={styles.forgotText}>{recover ? 'Back to sign in' : 'Forgot password?'}</Text>
                </Pressable>
              )}
            </Animated.View>
          </View>
          <Text style={[s.small, styles.centerText]}>
            By continuing you agree to the community guidelines. Suno Live is for adults 18 and over.
          </Text>
        </Page>
      </SafeAreaView>
    </View>
  );
}

/**
 * Lowest-priority back handler: registered before the navigator, so screens,
 * sheets and the tab history get the back press first. At the root it asks
 * for a second press instead of closing the app at once.
 */
function ExitGuard() {
  const last = useRef(0);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (Date.now() - last.current < 2000) return false;
      last.current = Date.now();
      notify('Press back again to exit');
      return true;
    });
    return () => sub.remove();
  }, []);
  return null;
}

const Tab = createBottomTabNavigator();
const renderTabs = (props: React.ComponentProps<typeof Tabs>) => <Tabs {...props} />;
const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: 'transparent', card: 'transparent', primary: palette.iris },
};
const screens = [Home, Explore, Create, Messages, Profile];
const names = ['Home', 'Explore', 'Create', 'Messages', 'Profile'];

function Main() {
  const { token, active, mini } = useSession();
  const profile = useData<{ data: Person }>('profile', !!token);
  const user = profile.data?.data;
  useLive(user?.id);
  if (!token) return <Account />;
  if (!user)
    return (
      <View style={s.night}>
        <Aurora />
        <SafeAreaView style={[s.base, s.center]}>
          {profile.isLoading ? (
            <Splash />
          ) : (
            <View style={styles.profileError}>
              <Problem error={profile.error || 'Profile unavailable'} retry={() => profile.refetch()} />
              <Btn quiet icon="log-out" label="Back to sign in" on={() => session('')} />
            </View>
          )}
        </SafeAreaView>
      </View>
    );
  return (
    <View style={s.night}>
      <Aurora />
      <ExitGuard />
      <SafeAreaView style={active && !mini ? s.hidden : s.base} edges={['top', 'left', 'right']}>
        <NavigationContainer theme={theme}>
          <Tab.Navigator
            tabBar={renderTabs}
            backBehavior="history"
            screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' }, animation: 'shift' }}
          >
            {screens.map((Screen, i) => (
              <Tab.Screen key={i} name={names[i]}>
                {() => <Screen user={user} />}
              </Tab.Screen>
            ))}
          </Tab.Navigator>
        </NavigationContainer>
      </SafeAreaView>
      <Incoming uid={user.id} />
      {active && <Stage key={active} id={active} user={user} />}
    </View>
  );
}

export default function App() {
  const [ready, set] = useState(false);
  const [intro, showIntro] = useState(false);
  useEffect(() => {
    const started = Date.now();
    Promise.all([
      Keychain.getGenericPassword()
        .then(value => {
          if (value) useSession.setState({ token: value.password });
          return !!value;
        })
        .catch(() => {
          notify('Could not restore sign-in', 'error');
          return false;
        }),
      Keychain.getGenericPassword(ONBOARDING).catch(() => false),
    ]).then(([signedIn, seen]) => {
      showIntro(!signedIn && !seen);
      // Let the brand animation land without delaying a fast start by much.
      setTimeout(() => set(true), Math.max(0, 1100 - (Date.now() - started)));
    });
  }, []);
  return (
    <SafeAreaProvider>
      <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
        <StatusBar barStyle="light-content" />
        <QueryClientProvider client={cache}>
          <View style={s.night}>
            {!ready ? (
              <Splash />
            ) : intro ? (
              <Onboarding
                done={() => {
                  showIntro(false);
                  Keychain.setGenericPassword('seen', '1', ONBOARDING).catch(() => undefined);
                }}
              />
            ) : (
              <Main />
            )}
            <Toasts />
          </View>
        </QueryClientProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashMark: { width: 180, height: 180, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  splashLogo: { boxShadow: glow(palette.magenta, 0.7, 40), borderRadius: 34 },
  authLogo: { boxShadow: glow(palette.magenta, 0.65, 34), borderRadius: 26 },
  splashHole: { position: 'absolute', width: 168, height: 168, borderRadius: 84, backgroundColor: '#0B0518' },
  splashWord: { color: 'white', fontSize: 42, letterSpacing: -1.4, ...display('black') },
  splashLive: { color: palette.rose },
  splashTag: { ...type.caption, color: palette.soft, letterSpacing: 4 },
  splashEq: { position: 'absolute', bottom: 70 },
  skipRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8 },
  skip: { color: palette.soft, fontSize: 15, ...display('semi') },
  slide: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30, gap: 12 },
  art: { width: 250, height: 250, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  artGlow: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundImage: 'radial-gradient(circle at center, rgba(255,61,200,0.38) 0%, rgba(154,77,255,0.14) 45%, rgba(7,3,14,0) 70%)',
  },
  artHole: {
    position: 'absolute',
    width: 226,
    height: 226,
    borderRadius: 113,
    backgroundImage: 'radial-gradient(circle at 50% 35%, #2A1252 0%, #12072A 70%)',
  },
  slideKicker: { color: palette.iris },
  slideTitle: { textAlign: 'center' },
  slideBody: { textAlign: 'center', color: palette.soft, maxWidth: 340 },
  footer: { paddingHorizontal: 24, paddingBottom: 24, gap: 22, alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 10 },
  dot: { width: 16, height: 6, borderRadius: 3, backgroundColor: palette.glassHi },
  dotOn: {
    position: 'absolute',
    left: 0,
    width: 16,
    height: 6,
    borderRadius: 3,
    backgroundImage: gradient.brand,
    boxShadow: glow(palette.magenta, 0.8, 8),
  },
  authHead: { alignItems: 'center', gap: 10, paddingTop: 6 },
  orbit: { alignItems: 'center', justifyContent: 'center' },
  orbitRing: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.14)',
    borderStyle: 'dashed',
  },
  planet: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.45)',
    boxShadow: glow(palette.magenta, 0.45, 12),
  },
  centerText: { textAlign: 'center' },
  edge: {
    borderRadius: 26,
    padding: 1.2,
    backgroundImage: gradient.edge,
    boxShadow: glow(palette.violet, 0.35, 30),
  },
  authCard: {
    gap: 12,
    padding: 18,
    borderRadius: 25,
    backgroundColor: 'rgba(18,8,40,0.94)',
    backgroundImage: 'linear-gradient(165deg, rgba(255,61,139,0.10) 0%, rgba(18,8,40,0) 40%, rgba(91,91,255,0.10) 100%)',
    overflow: 'hidden',
  },
  steps: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  stepTrack: { flex: 1, height: 5, borderRadius: 3, backgroundColor: palette.glassHi, overflow: 'hidden' },
  stepFill: { ...StyleSheet.absoluteFill, backgroundImage: gradient.brand, boxShadow: glow(palette.magenta, 0.8, 8) },
  forgot: { alignSelf: 'center', paddingVertical: 8, minHeight: 44, justifyContent: 'center' },
  forgotText: { color: palette.iris, fontSize: 14, ...display('semi') },
  profileError: { gap: 12, width: '100%', maxWidth: 420, padding: 20 },
});
