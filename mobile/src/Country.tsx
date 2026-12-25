import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useData } from './core';
import { Icon } from './Art';
import { Sheet } from './fx';
import { s, Field, Btn, Info } from './ui';
import { display, flag, gradient, palette, radius } from './theme';

type Place = { name: string; code: string; flag: string };

export function useCountries() {
  return useData<Place[]>('countries');
}

export function CountrySheet({
  open,
  close,
  value,
  select,
  all = false,
}: {
  open: boolean;
  close: () => void;
  value: string;
  select: (v: string) => void;
  all?: boolean;
}) {
  const [term, set] = useState('');
  const query = useCountries();
  const choose = (v: string) => {
    select(v);
    set('');
    close();
  };
  const list = (all ? [{ code: '', name: 'All countries', flag: '🌍' }] : [])
    .concat(query.data || [])
    .filter(c =>
      (c.code + ' ' + c.name).toLowerCase().includes(term.toLowerCase()),
    );
  return (
    <Sheet open={open} close={close} title="Choose a country" tall>
      <Field
        icon="search"
        placeholder="Search countries"
        value={term}
        onChangeText={set}
      />
      <FlatList
        style={styles.list}
        keyboardShouldPersistTaps="handled"
        data={list}
        initialNumToRender={18}
        keyExtractor={c => c.code || 'all'}
        ListEmptyComponent={
          query.error ? (
            <Btn quiet icon="refresh-cw" label="Retry loading" on={() => query.refetch()} />
          ) : (
            <Info>{query.isLoading ? 'Loading countries…' : 'No matches'}</Info>
          )
        }
        renderItem={({ item }) => {
          const on = item.code === value;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={item.name}
              style={[styles.item, on && styles.on]}
              onPress={() => choose(item.code)}
            >
              <Text style={styles.flag}>{item.flag || flag(item.code)}</Text>
              <Text style={[s.body, styles.name]} numberOfLines={1}>
                {item.name}
              </Text>
              {!!item.code && <Text style={styles.code}>{item.code}</Text>}
              {on && <Icon name="check" size={18} color="white" stroke={2.6} />}
            </Pressable>
          );
        }}
      />
    </Sheet>
  );
}

/** Field-style trigger that opens the country sheet. */
export function Country({
  value,
  select,
  all = false,
}: {
  value: string;
  select: (v: string) => void;
  all?: boolean;
}) {
  const [open, show] = useState(false);
  const query = useCountries();
  const current = query.data?.find(c => c.code === value);
  return (
    <View>
      <Pressable
        style={[s.input, s.inline]}
        accessibilityRole="button"
        accessibilityLabel={'Country, ' + (current?.name || value || 'all countries')}
        onPress={() => show(true)}
      >
        <Text style={styles.flag}>
          {current ? current.flag : value ? flag(value) : '🌍'}
        </Text>
        <View style={s.grow}>
          <Text style={s.body}>
            {current ? current.name : value || 'All countries'}
          </Text>
        </View>
        <Icon name="chevron-down" color={palette.soft} />
      </Pressable>
      <CountrySheet
        open={open}
        close={() => show(false)}
        value={value}
        select={select}
        all={all}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: 10, marginHorizontal: -4 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    marginBottom: 4,
  },
  on: { backgroundImage: gradient.brandSoft, borderWidth: 1, borderColor: palette.lineHi },
  flag: { fontSize: 22 },
  name: { flex: 1 },
  code: { color: palette.faint, fontSize: 12, ...display('bold') },
});
