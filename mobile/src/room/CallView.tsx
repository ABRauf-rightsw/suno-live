import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, Detail, Person, state } from '../core';
import { Duration } from '../Calls';
import { Aurora, Float, Ripple, Rise, useBack } from '../fx';
import { useVoice } from '../Voice';
import { s, Avatar, IconBtn } from '../ui';
import { display, palette } from '../theme';
import { VoiceChip } from './shared';

function Controls({ id, peer, leave }: { id: number; peer: Person; leave: () => unknown }) {
  const [talking, setTalking] = useState(false);
  const speak = useCallback(
    (ids: number[]) => setTalking(t => (t === ids.includes(peer.suno_id) ? t : !t)),
    [peer.suno_id],
  );
  const voice = useVoice({ id, publish: true, call: true, onTalking: speak });
  return (
    <>
      <View style={styles.middle}>
        <View style={styles.ring}>
          <Ripple size={200} color={palette.mint} rings={3} speed={1800} active={talking} />
          <Float duration={3200}>
            <Avatar person={peer} size={140} speaking={talking} />
          </Float>
        </View>
      </View>
      <View style={styles.status}>
        <VoiceChip voice={voice} />
      </View>
      <View style={styles.controls}>
        <View style={styles.control}>
          <IconBtn
            icon={voice.muted ? 'mic-off' : 'mic'}
            label={voice.muted ? 'Unmute' : 'Mute'}
            active={voice.muted}
            size={64}
            on={voice.toggleMute}
          />
          <Text style={styles.label}>{voice.muted ? 'Unmute' : 'Mute'}</Text>
        </View>
        <View style={styles.control}>
          <IconBtn icon="phone-off" label="End call" tone="danger" size={76} on={leave} />
          <Text style={styles.label}>End</Text>
        </View>
        <View style={styles.control}>
          <IconBtn
            icon={voice.speaker ? 'volume-2' : 'volume-x'}
            label={voice.speaker ? 'Use earpiece' : 'Use speaker'}
            active={voice.speaker}
            size={64}
            on={voice.toggleSpeaker}
          />
          <Text style={styles.label}>Speaker</Text>
        </View>
      </View>
    </>
  );
}

export function CallView({ data, user, mini }: { data: Detail; user: Person; mini: boolean }) {
  const r = data.room;
  const peer = r.members.find(p => p.user_id !== user.id)?.user || r.owner;
  const connected = r.members.every(m => m.accepted);
  useBack(!mini, () => state({ mini: true }));
  const leave = async () => {
    try {
      await api.post('rooms/' + r.id + '/leave');
    } finally {
      state({ active: undefined, mini: false });
    }
  };
  return (
    <View style={styles.root}>
      <Aurora tint="live" dense />
      <SafeAreaView style={styles.wrap} edges={['top', 'left', 'right', 'bottom']}>
        <View style={s.between}>
          <IconBtn icon="minimize-2" label="Minimize" on={() => state({ mini: true })} />
          <Text style={styles.kicker}>VOICE CALL</Text>
          <View style={styles.spacer} />
        </View>
        <Rise from="fade" style={styles.who}>
          <Text style={[s.hero, styles.center]} numberOfLines={2}>
            {peer.name}
          </Text>
          {connected && r.answered_at ? (
            <Duration since={r.answered_at} style={styles.duration} />
          ) : (
            <Text style={[s.muted, styles.center]}>{r.closed_at ? 'Call ended' : 'Ringing…'}</Text>
          )}
        </Rise>
        {connected ? (
          <Controls id={r.id} peer={peer} leave={leave} />
        ) : (
          <>
            <View style={styles.middle}>
              <View style={styles.ring}>
                <Ripple size={200} color={palette.iris} rings={3} speed={2400} />
                <Float duration={3200}>
                  <Avatar person={peer} size={140} />
                </Float>
              </View>
            </View>
            <View style={styles.controls}>
              <View style={styles.control}>
                <IconBtn icon="phone-off" label="Cancel call" tone="danger" size={76} on={leave} />
                <Text style={styles.label}>Cancel</Text>
              </View>
            </View>
          </>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.night },
  wrap: { flex: 1, padding: 20, justifyContent: 'space-between' },
  kicker: { color: palette.mint, fontSize: 11, letterSpacing: 1.6, ...display('bold') },
  spacer: { width: 44 },
  who: { alignItems: 'center', gap: 6 },
  center: { textAlign: 'center' },
  duration: { fontSize: 18 },
  middle: { alignItems: 'center' },
  ring: { width: 210, height: 210, alignItems: 'center', justifyContent: 'center' },
  status: { paddingHorizontal: 10 },
  controls: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingBottom: 18 },
  control: { alignItems: 'center', gap: 10 },
  label: { color: palette.text, fontSize: 13, ...display('semi') },
});
