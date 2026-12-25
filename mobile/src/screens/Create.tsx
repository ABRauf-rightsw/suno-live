import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { pick, types } from '@react-native-documents/picker';
import { Person, useData } from '../core';
import { Icon } from '../Art';
import { Equalizer, Press, Rise, Sheen } from '../fx';
import { create } from '../rooms';
import { s, Avatar, Btn, Chip, Field, Header, Page, Rail, Section, Segmented } from '../ui';
import { coverFor, display, flag, glow, gradient, palette, radius, type } from '../theme';

type Picked = { uri: string; name: string | null; type: string | null };
const layouts = [4, 8, 12, 16, 20];

function SeatPreview({ count, on }: { count: number; on: boolean }) {
  const cols = count === 20 ? 5 : 4;
  return (
    <View style={[styles.dots, { width: cols * 9 }]}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.dot, on && styles.dotOn]} />
      ))}
    </View>
  );
}

export function Create({ user }: { user?: Person }) {
  const cats = useData<string[]>('categories');
  const [description, describe] = useState(''),
    [cover, picture] = useState<Picked>(),
    [name, set] = useState(''),
    [category, cat] = useState(''),
    [announcement, note] = useState(''),
    [password, pass] = useState(''),
    [privacy, setPrivacy] = useState('public'),
    [seats, choose] = useState(8);
  const topics = cats.data || [];
  // The server only accepts enabled categories; fall back to the first one offered.
  const topic = category || (topics.includes('Friendship') ? 'Friendship' : topics[0] || 'Friendship');
  return (
    <Page narrow>
      <Header kicker="NEW ROOM" title="Go live" subtitle="Set the stage, then invite people in." />
      <Rise>
        <View style={styles.preview}>
          {cover ? (
            <Image source={{ uri: cover.uri }} style={StyleSheet.absoluteFill} />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundImage: coverFor(name.length + seats) }]} />
          )}
          <View style={styles.previewShade} />
          <Sheen duration={4400} />
          <View style={s.between}>
            <View style={styles.live}>
              <Equalizer color="white" height={10} bars={3} />
              <Text style={styles.liveText}>LIVE PREVIEW</Text>
            </View>
            <Press
              accessibilityRole="button"
              accessibilityLabel={cover ? 'Change cover' : 'Add cover'}
              onPress={async () => {
                try {
                  picture((await pick({ type: [types.images] }))[0]);
                } catch {
                  // Picker dismissed.
                }
              }}
              style={styles.coverBtn}
            >
              <Icon name="camera" size={16} color="white" />
              <Text style={styles.coverText}>{cover ? 'Change' : 'Add cover'}</Text>
            </Press>
          </View>
          <View style={styles.previewBody}>
            <Text style={styles.previewName} numberOfLines={2}>
              {name || 'Your room name'}
            </Text>
            <View style={s.inline}>
              {user && <Avatar person={user} size={24} badge={false} />}
              <Text style={styles.previewMeta} numberOfLines={1}>
                {(user ? flag(user.country) + '  ' : '') + topic + '  ·  ' + seats + ' mics' + (privacy === 'private' ? '  ·  🔒' : '')}
              </Text>
            </View>
          </View>
        </View>
      </Rise>
      <Rise index={1}>
        <View style={s.stack}>
          <Field icon="sparkles" placeholder="Room name" maxLength={80} value={name} onChangeText={set} />
          <Field
            icon="text-align-start"
            placeholder="What’s it about?"
            maxLength={800}
            value={description}
            onChangeText={describe}
            multiline
          />
        </View>
      </Rise>
      <Section title="Topic" icon="hash">
        <Rail>
          {topics.map(c => (
            <Chip key={c} label={c} active={topic === c} on={() => cat(c)} />
          ))}
        </Rail>
      </Section>
      <Section title="Microphone seats" icon="mic">
        <View style={styles.seats}>
          {layouts.map(v => (
            <Press
              key={v}
              accessibilityRole="button"
              accessibilityLabel={v + ' seats'}
              accessibilityState={{ selected: seats === v }}
              onPress={() => choose(v)}
              style={[styles.seat, seats === v && styles.seatOn]}
            >
              <SeatPreview count={v} on={seats === v} />
              <Text style={[styles.seatText, seats === v && styles.seatTextOn]}>{String(v)}</Text>
            </Press>
          ))}
        </View>
      </Section>
      <Section title="Who can join" icon="shield-check">
        <Segmented
          items={[
            ['public', 'Everyone'],
            ['private', 'With password'],
          ]}
          value={privacy}
          change={setPrivacy}
        />
        {privacy === 'private' && (
          <Rise>
            <Field placeholder="Room password · at least 4 characters" value={password} onChangeText={pass} secureTextEntry />
          </Rise>
        )}
      </Section>
      <Field icon="megaphone" placeholder="Announcement (optional)" maxLength={255} value={announcement} onChangeText={note} />
      <Btn
        size="lg"
        icon="radio-tower"
        label="Go live now"
        on={() => {
          const data = new FormData();
          Object.entries({
            name,
            description,
            category: topic,
            announcement,
            password: privacy === 'private' ? password : '',
            seats: String(seats),
            kind: 'room',
          }).forEach(([key, v]) => data.append(key, v));
          if (cover) data.append('cover', cover);
          return create(data);
        }}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  preview: {
    height: 210,
    borderRadius: radius.xl,
    overflow: 'hidden',
    padding: 16,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    boxShadow: glow(palette.magenta, 0.4, 30),
  },
  previewShade: {
    ...StyleSheet.absoluteFill,
    backgroundImage: 'linear-gradient(180deg, rgba(7,3,14,0.1) 0%, rgba(7,3,14,0.8) 100%)',
  },
  live: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundImage: gradient.danger,
  },
  liveText: { color: 'white', fontSize: 10.5, letterSpacing: 0.8, ...display('black') },
  coverBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 99,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  coverText: { color: 'white', fontSize: 13, ...display('semi') },
  previewBody: { gap: 8 },
  previewName: { color: 'white', ...type.title },
  previewMeta: { color: 'rgba(255,255,255,0.85)', fontSize: 13, flexShrink: 1 },
  seats: { flexDirection: 'row', gap: 8 },
  seat: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: palette.glass,
    borderWidth: 1,
    borderColor: palette.line,
  },
  seatOn: {
    backgroundImage: gradient.brandSoft,
    borderColor: palette.iris,
    boxShadow: glow(palette.violet, 0.45, 16),
  },
  seatText: { color: palette.soft, fontSize: 16, ...display('black') },
  seatTextOn: { color: 'white' },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, justifyContent: 'center', minHeight: 24, alignContent: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: palette.faint },
  dotOn: { backgroundColor: palette.mint },
});
