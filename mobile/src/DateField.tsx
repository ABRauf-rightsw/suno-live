/**
 * Date entry that accepts typing (YYYY-MM-DD, digits are masked as you go)
 * and offers a calendar sheet with month paging and a year grid.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInLeft, SlideInRight, ZoomIn } from 'react-native-reanimated';
import { Icon } from './Art';
import { Press, Sheet } from './fx';
import { Btn, Field } from './ui';
import { display, glow, gradient, palette, radius } from './theme';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export const dateMask = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 4), d.slice(4, 6), d.slice(6, 8)].filter(Boolean).join('-');
};
const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function parseDate(v?: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '');
  if (!m) return undefined;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3] ? d : undefined;
}
/** The latest birth date for someone who is at least `years` old today. */
export function adultCutoff(years = 18, today = new Date()) {
  return new Date(today.getFullYear() - years, today.getMonth(), today.getDate());
}

export function Calendar({
  value,
  change,
  min,
  max,
}: {
  value?: Date;
  change: (d: Date) => void;
  min: Date;
  max: Date;
}) {
  const start = value || max;
  const [view, setView] = useState({ y: start.getFullYear(), m: start.getMonth(), dir: 0 });
  const [years, showYears] = useState(false);
  const cells = useMemo(() => {
    const first = new Date(view.y, view.m, 1).getDay();
    const count = new Date(view.y, view.m + 1, 0).getDate();
    return [...Array(first).fill(0), ...Array.from({ length: count }, (_, i) => i + 1)];
  }, [view]);
  const step = (dir: number) =>
    setView(v => {
      const d = new Date(v.y, v.m + dir, 1);
      return { y: d.getFullYear(), m: d.getMonth(), dir };
    });
  const canBack = new Date(view.y, view.m, 1) > min;
  const canNext = new Date(view.y, view.m + 1, 1) <= max;
  const yearList = useMemo(() => {
    const list: number[] = [];
    for (let y = max.getFullYear(); y >= min.getFullYear(); y--) list.push(y);
    return list;
  }, [min, max]);
  const yearsRef = useRef<FlatList<number>>(null);
  useEffect(() => {
    if (!years) return;
    const index = yearList.indexOf(view.y);
    if (index > 8) setTimeout(() => yearsRef.current?.scrollToIndex({ index: Math.floor(index / 4) * 4, animated: false }), 0);
  }, [years, yearList, view.y]);

  return (
    <View style={styles.calendar}>
      <View style={styles.head}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={years ? 'Show days' : 'Choose year'}
          onPress={() => showYears(!years)}
          style={styles.title}
        >
          <Text style={styles.month}>{MONTHS[view.m]}</Text>
          <View style={styles.yearPill}>
            <Text style={styles.year}>{view.y}</Text>
            <Icon name={years ? 'chevron-up' : 'chevron-down'} size={14} color="white" stroke={2.6} />
          </View>
        </Pressable>
        {!years && (
          <View style={styles.arrows}>
            <Press accessibilityRole="button" accessibilityLabel="Previous month" disabled={!canBack} onPress={() => step(-1)} style={[styles.arrow, !canBack && styles.off]}>
              <Icon name="chevron-left" size={20} color={palette.text} />
            </Press>
            <Press accessibilityRole="button" accessibilityLabel="Next month" disabled={!canNext} onPress={() => step(1)} style={[styles.arrow, !canNext && styles.off]}>
              <Icon name="chevron-right" size={20} color={palette.text} />
            </Press>
          </View>
        )}
      </View>
      {years ? (
        <Animated.View entering={FadeIn.duration(180)} style={styles.yearBox}>
          <FlatList
            ref={yearsRef}
            data={yearList}
            numColumns={4}
            keyExtractor={String}
            getItemLayout={(_, index) => ({ length: 52, offset: 52 * Math.floor(index / 4), index })}
            onScrollToIndexFailed={() => undefined}
            renderItem={({ item }) => {
              const on = item === view.y;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    const m = item === max.getFullYear() ? Math.min(view.m, max.getMonth()) : item === min.getFullYear() ? Math.max(view.m, min.getMonth()) : view.m;
                    setView({ y: item, m, dir: 0 });
                    showYears(false);
                  }}
                  style={[styles.yearCell, on && styles.dayOn]}
                >
                  <Text style={[styles.yearText, on && styles.dayTextOn]}>{item}</Text>
                </Pressable>
              );
            }}
          />
        </Animated.View>
      ) : (
        <>
          <View style={styles.week}>
            {DAYS.map((d, i) => (
              <Text key={i} style={styles.weekDay}>
                {d}
              </Text>
            ))}
          </View>
          <Animated.View
            key={view.y * 12 + view.m}
            entering={view.dir > 0 ? SlideInRight.springify().damping(18) : view.dir < 0 ? SlideInLeft.springify().damping(18) : FadeIn}
            style={styles.days}
          >
            {cells.map((day, i) => {
              if (!day) return <View key={'e' + i} style={styles.cell} />;
              const date = new Date(view.y, view.m, day);
              const on = !!value && iso(value) === iso(date);
              const disabled = date > max || date < min;
              return (
                <Pressable
                  key={day}
                  accessibilityRole="button"
                  accessibilityLabel={`${day} ${MONTHS[view.m]} ${view.y}`}
                  accessibilityState={{ selected: on, disabled }}
                  disabled={disabled}
                  onPress={() => change(date)}
                  style={styles.cell}
                >
                  {on ? (
                    <Animated.View entering={ZoomIn.springify().damping(12)} style={[styles.day, styles.dayOn]}>
                      <Text style={[styles.dayText, styles.dayTextOn]}>{day}</Text>
                    </Animated.View>
                  ) : (
                    <View style={styles.day}>
                      <Text style={[styles.dayText, disabled && styles.dayOff]}>{day}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </Animated.View>
        </>
      )}
    </View>
  );
}

/** Text field with a calendar button. `value` is YYYY-MM-DD (or partial while typing). */
export function DateField({
  value,
  change,
  placeholder = 'Birth date · YYYY-MM-DD',
  min = new Date(1930, 0, 1),
  max = adultCutoff(),
  title = 'Your birth date',
}: {
  value: string;
  change: (v: string) => void;
  placeholder?: string;
  min?: Date;
  max?: Date;
  title?: string;
}) {
  const [open, show] = useState(false);
  const picked = parseDate(value);
  const [draft, setDraft] = useState<Date | undefined>(picked);
  return (
    <>
      <Field
        icon="calendar-days"
        placeholder={placeholder}
        keyboardType="number-pad"
        maxLength={10}
        value={value}
        onChangeText={v => change(dateMask(v))}
        right={
          <Press
            accessibilityRole="button"
            accessibilityLabel="Open calendar"
            onPress={() => {
              setDraft(parseDate(value));
              show(true);
            }}
            style={styles.open}
          >
            <Icon name="calendar-days" size={18} color="white" stroke={2.2} />
          </Press>
        }
      />
      <Sheet open={open} close={() => show(false)} title={title}>
        <View style={styles.sheet}>
          <Calendar value={draft} change={setDraft} min={min} max={max} />
          <Text style={styles.hint}>{draft ? draft.toDateString() : 'You must be 18 or older to join.'}</Text>
          <Btn
            size="lg"
            full
            icon="check"
            label="Use this date"
            disabled={!draft}
            on={() => {
              if (draft) change(iso(draft));
              show(false);
            }}
          />
        </View>
      </Sheet>
    </>
  );
}

const CELL = `${100 / 7}%` as const;
const styles = StyleSheet.create({
  sheet: { paddingHorizontal: 18, gap: 14 },
  calendar: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  month: { color: palette.ink, fontSize: 22, letterSpacing: -0.4, ...display('black') },
  yearPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundImage: gradient.brand,
    boxShadow: glow(palette.magenta, 0.45, 14),
  },
  year: { color: 'white', fontSize: 15, ...display('bold') },
  arrows: { flexDirection: 'row', gap: 8 },
  arrow: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.glassHi,
    borderWidth: 1,
    borderColor: palette.line,
  },
  off: { opacity: 0.3 },
  week: { flexDirection: 'row' },
  weekDay: { width: CELL, textAlign: 'center', color: palette.faint, fontSize: 12, ...display('bold') },
  days: { flexDirection: 'row', flexWrap: 'wrap', minHeight: 6 * 46 },
  cell: { width: CELL, height: 46, alignItems: 'center', justifyContent: 'center' },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundImage: gradient.brand, boxShadow: glow(palette.magenta, 0.6, 16) },
  dayText: { color: palette.text, fontSize: 15, ...display('semi') },
  dayTextOn: { color: 'white', ...display('black') },
  dayOff: { color: palette.faint, opacity: 0.45 },
  yearBox: { height: 6 * 46 + 26 },
  yearCell: { flex: 1, margin: 5, height: 42, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.glass },
  yearText: { color: palette.text, fontSize: 15, ...display('semi') },
  hint: { color: palette.soft, textAlign: 'center', fontSize: 13 },
  open: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: gradient.brand,
    boxShadow: glow(palette.magenta, 0.4, 10),
  },
});
