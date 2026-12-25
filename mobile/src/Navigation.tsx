import React, { useEffect, useState } from 'react';
import {
  Pressable,
  Text,
  StyleSheet,
  View,
  useWindowDimensions,
  Keyboard,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Glyph, Icon } from './Art';
import { layout } from './layout';
import { Beat, Press, Ripple } from './fx';
import { display, glow, gradient, motion, palette } from './theme';

const icons: Glyph[] = ['house', 'compass', 'plus', 'messages-square', 'user-round'];
const labels = ['Home', 'Discover', 'Go live', 'Inbox', 'Me'];

function Tab({
  index,
  selected,
  label,
  showLabel,
  press,
}: {
  index: number;
  selected: boolean;
  label: string;
  showLabel: boolean;
  press: () => void;
}) {
  const lift = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    lift.value = withSpring(selected ? 1 : 0, motion.spring);
  }, [selected, lift]);
  const icon = useAnimatedStyle(() => ({
    transform: [{ translateY: -lift.value * 2 }, { scale: 1 + lift.value * 0.12 }],
  }));
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={styles.tab}
      onPress={press}
    >
      <Animated.View style={icon}>
        <Icon
          name={icons[index]}
          color={selected ? '#FFFFFF' : palette.soft}
          size={23}
          stroke={selected ? 2.3 : 1.9}
        />
      </Animated.View>
      {showLabel && (
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}
          style={[styles.text, selected && styles.active]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function Tabs({ state, navigation }: BottomTabBarProps) {
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [width, set] = useState(0);
  const [typing, show] = useState(Keyboard.isVisible());
  useEffect(() => {
    const up = Keyboard.addListener('keyboardDidShow', () => show(true));
    const down = Keyboard.addListener('keyboardDidHide', () => show(false));
    return () => {
      up.remove();
      down.remove();
    };
  }, []);
  const slot = width / state.routes.length;
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withSpring(state.index * slot, motion.spring);
  }, [state.index, slot, x]);
  const glider = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  if (typing) return null;
  const go = (index: number) => {
    const route = state.routes[index];
    const e = navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    if (state.index !== index && !e.defaultPrevented)
      navigation.navigate(route.name);
  };
  const showLabels = layout(width + 24, fontScale).showLabels;
  return (
    <View
      pointerEvents="box-none"
      style={[styles.dock, { paddingBottom: Math.max(insets.bottom, 10) }]}
    >
      <View style={styles.bar}>
        <View style={styles.tabs} onLayout={e => set(e.nativeEvent.layout.width)}>
          {!!slot && state.index !== 2 && (
            <Animated.View style={[styles.glider, { width: slot }, glider]}>
              <View style={styles.glow} />
            </Animated.View>
          )}
          {state.routes.map((route, index) =>
            index === 2 ? (
              <View key={route.key} style={styles.tab}>
                <Beat duration={2400}>
                  <Press
                    accessibilityRole="tab"
                    accessibilityLabel="Create"
                    accessibilityHint="Start a voice room"
                    accessibilityState={{ selected: state.index === 2 }}
                    onPress={() => go(2)}
                    scale={0.88}
                    style={styles.add}
                  >
                    <Ripple size={58} color={palette.magenta} rings={1} speed={2400} />
                    <View style={styles.addFace}>
                      <Icon name="mic-vocal" size={24} color="white" stroke={2.3} />
                    </View>
                  </Press>
                </Beat>
              </View>
            ) : (
              <Tab
                key={route.key}
                index={index}
                selected={state.index === index}
                label={labels[index]}
                showLabel={showLabels}
                press={() => go(index)}
              />
            ),
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
  },
  bar: {
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    borderRadius: 30,
    backgroundColor: 'rgba(20,14,52,0.94)',
    backgroundImage:
      'linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.02) 100%)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    boxShadow: '0px 18px 40px rgba(0,0,0,0.55), inset 0px 1px 0px rgba(255,255,255,0.12)',
  },
  tabs: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
  },
  glider: {
    position: 'absolute',
    top: 6,
    bottom: 6,
    left: 0,
    alignItems: 'center',
  },
  glow: {
    flex: 1,
    width: '78%',
    borderRadius: 22,
    backgroundImage: gradient.brandSoft,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    boxShadow: glow(palette.violet, 0.4, 18),
  },
  tab: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
    gap: 3,
  },
  text: { fontSize: 10.5, color: palette.soft, ...display('semi') },
  active: { color: '#FFFFFF' },
  add: {
    width: 58,
    height: 58,
    marginTop: -24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addFace: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: gradient.brand,
    borderWidth: 3,
    borderColor: palette.night,
    boxShadow: glow(palette.magenta, 0.6, 24),
  },
});
