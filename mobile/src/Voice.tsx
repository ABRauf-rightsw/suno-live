/**
 * Agora voice session for one room or call.
 *
 * The server decides who may publish (seat holders and call parties) and
 * signs short-lived tokens; this hook never claims a connection the SDK has
 * not confirmed. It joins once per room and switches between audience and
 * broadcaster in place, so remote audio keeps playing when someone takes or
 * leaves a seat.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Linking,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import axios from 'axios';
import {
  AudioScenarioType,
  ChannelProfileType,
  ClientRoleType,
  ConnectionChangedReasonType,
  ConnectionStateType,
  createAgoraRtcEngine,
  IRtcEngine,
  IRtcEngineEventHandler,
  LocalAudioStreamReason,
  LocalAudioStreamState,
} from 'react-native-agora';
import { api, explain } from './core';

export type Grant = {
  appId: string;
  uid: number;
  channel: string;
  publisher: boolean;
  token: string;
  ttl?: number;
};
export type VoicePhase =
  | 'authorizing'
  | 'joining'
  | 'connected'
  | 'reconnecting'
  | 'failed';
export type VoiceState = {
  phase: VoicePhase;
  message: string;
  detail?: string;
  retriable: boolean;
  canPublish: boolean;
  muted: boolean;
  speaker: boolean;
  micBlocked: boolean;
};

const JOIN_TIMEOUT = 15000;
const MAX_AUTO_RETRIES = 3;

class VoiceError extends Error {
  constructor(
    message: string,
    public retryIn: number | false = false,
    public detail?: string,
  ) {
    super(message);
  }
}

/** Turn a token-request failure into a message and a retry policy. */
export function classify(e: unknown, attempt = 0): VoiceError {
  if (e instanceof VoiceError) return e;
  const backoff = Math.min(15000, 2000 * 2 ** attempt);
  if (axios.isAxiosError(e)) {
    const status = e.response?.status;
    const data = (e.response?.data || {}) as {
      code?: string;
      problems?: string[];
      retry_after?: number;
      message?: string;
    };
    if (!e.response) return new VoiceError(explain(e), backoff);
    if (status === 503 && data.code === 'voice_not_configured')
      return new VoiceError(
        'Voice isn’t set up on the server yet.',
        false,
        data.problems?.join(' · '),
      );
    if (status === 409)
      return new VoiceError(
        explain(e),
        Math.min(120, Math.max(1, data.retry_after || 5)) * 1000 + 300,
      );
    if (status && status >= 500 && status !== 503)
      return new VoiceError(explain(e), backoff);
    return new VoiceError(explain(e));
  }
  return new VoiceError(explain(e), backoff);
}

const failureReasons: Partial<Record<ConnectionChangedReasonType, string>> = {
  [ConnectionChangedReasonType.ConnectionChangedInvalidAppId]:
    'The voice service rejected this app’s App ID. Check AGORA_APP_ID on the server.',
  [ConnectionChangedReasonType.ConnectionChangedInvalidChannelName]:
    'The voice channel name was rejected.',
  [ConnectionChangedReasonType.ConnectionChangedInvalidToken]:
    'The voice service rejected the token. Check that AGORA_APP_CERTIFICATE is the primary certificate for this App ID.',
  [ConnectionChangedReasonType.ConnectionChangedTokenExpired]:
    'Your voice pass expired.',
  [ConnectionChangedReasonType.ConnectionChangedBannedByServer]:
    'The voice service removed you from this room.',
  [ConnectionChangedReasonType.ConnectionChangedRejectedByServer]:
    'The voice service refused the connection.',
  [ConnectionChangedReasonType.ConnectionChangedJoinFailed]:
    'Couldn’t join the voice channel.',
};

async function microphoneAllowed() {
  if (Platform.OS !== 'android') return true;
  const permission = PermissionsAndroid.PERMISSIONS.RECORD_AUDIO;
  if (await PermissionsAndroid.check(permission)) return true;
  return (await PermissionsAndroid.request(permission)) === 'granted';
}

export function openSettings() {
  Linking.openSettings().catch(() => undefined);
}

export function useVoice({
  id,
  publish,
  call = false,
  onTalking,
}: {
  id: number;
  /** Whether room state says this user holds an unmuted seat (or is in a call). */
  publish: boolean;
  call?: boolean;
  onTalking: (uids: number[]) => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<VoiceState>({
    phase: 'authorizing',
    message: 'Getting your voice pass…',
    retriable: false,
    canPublish: false,
    muted: !call,
    speaker: !call,
    micBlocked: false,
  });
  const engineRef = useRef<IRtcEngine | null>(null);
  const grantRef = useRef<Grant | null>(null);
  const joined = useRef(false);
  const autoRetries = useRef(0);
  const publishRef = useRef(publish);
  publishRef.current = publish;
  const stateRef = useRef(state);
  stateRef.current = state;
  const talkRef = useRef(onTalking);
  talkRef.current = onTalking;

  const grant = useCallback(
    async (): Promise<Grant> => (await api.post('agora/' + id)).data,
    [id],
  );

  // One engine per room (and per manual or automatic retry).
  useEffect(() => {
    let done = false;
    let engine: IRtcEngine | undefined;
    let joinTimer: ReturnType<typeof setTimeout> | undefined;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    joined.current = false;
    const update = (p: Partial<VoiceState>) => {
      if (!done) setState(prev => ({ ...prev, ...p }));
    };
    const teardown = () => {
      clearTimeout(joinTimer);
      const e = engine;
      engine = undefined;
      engineRef.current = null;
      joined.current = false;
      if (e) {
        try {
          e.leaveChannel();
          e.release();
        } catch {
          // Engine already gone.
        }
      }
      talkRef.current([]);
    };
    const fail = (error: unknown) => {
      if (done) return;
      const v = classify(error, autoRetries.current);
      // Never release inside an SDK callback: defer to the next tick.
      setTimeout(teardown, 0);
      const auto = v.retryIn !== false && autoRetries.current < MAX_AUTO_RETRIES;
      update({
        phase: 'failed',
        message: v.message,
        detail: v.detail,
        retriable: v.retryIn !== false || !v.detail,
        canPublish: false,
      });
      if (auto) {
        autoRetries.current += 1;
        retryTimer = setTimeout(
          () => !done && setAttempt(a => a + 1),
          v.retryIn as number,
        );
      }
    };
    // The SDK has given up on this connection: join again with a fresh pass.
    const rejoin = (message: string) => {
      if (done) return;
      if (autoRetries.current >= MAX_AUTO_RETRIES) {
        fail(new VoiceError(message));
        return;
      }
      autoRetries.current += 1;
      setTimeout(teardown, 0);
      update({ phase: 'reconnecting', message: message + ' Reconnecting…', canPublish: false });
      retryTimer = setTimeout(() => !done && setAttempt(n => n + 1), 300);
    };
    const renew = async () => {
      const g = await grant();
      if (done || !engine) return;
      grantRef.current = g;
      const current = stateRef.current.canPublish;
      if (g.publisher !== current) {
        await applyRole(g);
      } else if (engine.renewToken(g.token) < 0) {
        throw new VoiceError('Couldn’t renew your voice pass.', 3000);
      }
    };
    const applyRole = async (g: Grant) => {
      if (!engine) return;
      let speak = g.publisher;
      let blocked = false;
      if (speak && !(await microphoneAllowed())) {
        speak = false;
        blocked = true;
      }
      if (done || !engine) return;
      const result = engine.updateChannelMediaOptions({
        token: g.token,
        clientRoleType: speak
          ? ClientRoleType.ClientRoleBroadcaster
          : ClientRoleType.ClientRoleAudience,
        publishMicrophoneTrack: speak && call,
      });
      if (result < 0) throw new VoiceError('Couldn’t change your speaker role.', 3000);
      update({ canPublish: speak, muted: !(speak && call), micBlocked: blocked });
    };
    const handler: IRtcEngineEventHandler = {
      onJoinChannelSuccess: () => {
        clearTimeout(joinTimer);
        joined.current = true;
        autoRetries.current = 0;
        engine?.setEnableSpeakerphone(stateRef.current.speaker);
        update({ phase: 'connected', message: 'Voice connected', detail: undefined, retriable: false });
      },
      onRejoinChannelSuccess: () =>
        update({ phase: 'connected', message: 'Voice connected' }),
      onConnectionStateChanged: (_, value, reason) => {
        if (value === ConnectionStateType.ConnectionStateReconnecting)
          update({ phase: 'reconnecting', message: 'Reconnecting voice…' });
        else if (value === ConnectionStateType.ConnectionStateConnected && joined.current)
          update({ phase: 'connected', message: 'Voice connected' });
        else if (value === ConnectionStateType.ConnectionStateFailed) {
          if (reason === ConnectionChangedReasonType.ConnectionChangedTokenExpired) {
            rejoin('Your voice pass expired.');
            return;
          }
          const fatal =
            reason === ConnectionChangedReasonType.ConnectionChangedInvalidAppId ||
            reason === ConnectionChangedReasonType.ConnectionChangedInvalidToken ||
            reason === ConnectionChangedReasonType.ConnectionChangedBannedByServer;
          fail(
            new VoiceError(
              failureReasons[reason] || 'Voice connection lost.',
              fatal ? false : 4000,
              fatal ? 'Agora reason code ' + reason : undefined,
            ),
          );
        }
      },
      onAudioVolumeIndication: (_, speakers) => {
        const own = grantRef.current?.uid;
        const live = stateRef.current.canPublish && !stateRef.current.muted;
        talkRef.current(
          speakers
            .filter(a => (a.volume || 0) > 12 && (a.uid || live))
            .map(a => (a.uid ? a.uid : own || 0))
            .filter(Boolean),
        );
      },
      onLocalAudioStateChanged: (_, value, reason) => {
        if (
          value === LocalAudioStreamState.LocalAudioStreamStateFailed &&
          reason === LocalAudioStreamReason.LocalAudioStreamReasonDeviceNoPermission
        )
          update({ micBlocked: true, muted: true });
      },
      onTokenPrivilegeWillExpire: () => {
        renew().catch(fail);
      },
      onRequestToken: () => {
        renew().catch(fail);
      },
    };
    async function start() {
      update({ phase: 'authorizing', message: 'Getting your voice pass…', detail: undefined });
      const g = await grant();
      if (done) return;
      grantRef.current = g;
      let speak = g.publisher;
      let blocked = false;
      if (speak && !(await microphoneAllowed())) {
        // Listening still works without the microphone.
        speak = false;
        blocked = true;
      }
      if (done) return;
      update({ phase: 'joining', message: 'Joining voice…', micBlocked: blocked });
      engine = createAgoraRtcEngine();
      if (
        engine.initialize({
          appId: g.appId,
          channelProfile: ChannelProfileType.ChannelProfileLiveBroadcasting,
          audioScenario: AudioScenarioType.AudioScenarioChatroom,
        }) < 0
      )
        throw new VoiceError('The voice engine could not start on this device.', 3000);
      engine.registerEventHandler(handler);
      engine.enableAudio();
      engine.setDefaultAudioRouteToSpeakerphone(!call);
      engine.enableAudioVolumeIndication(300, 3, true);
      const code = engine.joinChannel(g.token, g.channel, g.uid, {
        clientRoleType: speak
          ? ClientRoleType.ClientRoleBroadcaster
          : ClientRoleType.ClientRoleAudience,
        publishMicrophoneTrack: speak && call,
        autoSubscribeAudio: true,
        autoSubscribeVideo: false,
      });
      if (code < 0)
        throw new VoiceError('Couldn’t join the voice channel (code ' + code + ').', 3000);
      engineRef.current = engine;
      update({ canPublish: speak, muted: !(speak && call) });
      joinTimer = setTimeout(
        () =>
          !joined.current &&
          fail(
            new VoiceError(
              'Voice is taking too long to connect. Check your connection.',
              3000,
            ),
          ),
        JOIN_TIMEOUT,
      );
    }
    start().catch(fail);
    return () => {
      done = true;
      clearTimeout(retryTimer);
      teardown();
    };
  }, [id, attempt, call, grant]);

  // Switch role in place when a seat is taken, left, muted or unmuted.
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || state.phase !== 'connected') return;
    // A blocked microphone keeps the user listening until they retry.
    if (publish === state.canPublish || (publish && state.micBlocked)) return;
    let cancelled = false;
    (async () => {
      const g = await grant();
      if (cancelled || engineRef.current !== engine) return;
      grantRef.current = g;
      let speak = g.publisher;
      let blocked = false;
      if (speak && !(await microphoneAllowed())) {
        speak = false;
        blocked = true;
      }
      if (cancelled || engineRef.current !== engine) return;
      if (
        engine.updateChannelMediaOptions({
          token: g.token,
          clientRoleType: speak
            ? ClientRoleType.ClientRoleBroadcaster
            : ClientRoleType.ClientRoleAudience,
          publishMicrophoneTrack: false,
        }) < 0
      )
        throw new Error('role');
      setState(prev => ({ ...prev, canPublish: speak, muted: true, micBlocked: blocked }));
    })().catch(() => {
      if (!cancelled)
        setState(prev => ({
          ...prev,
          message: 'Couldn’t update your microphone. Tap reconnect.',
          retriable: true,
        }));
    });
    return () => {
      cancelled = true;
    };
  }, [publish, state.phase, state.canPublish, state.micBlocked, grant]);

  // Coming back to the app after a network failure: try again.
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => {
      if (
        s === 'active' &&
        stateRef.current.phase === 'failed' &&
        stateRef.current.retriable
      ) {
        autoRetries.current = 0;
        setAttempt(a => a + 1);
      }
    });
    return () => sub.remove();
  }, []);

  // Free the server-side grant when leaving for good.
  useEffect(
    () => () => {
      api.delete('agora/' + id).catch(() => undefined);
    },
    [id],
  );

  const toggleMute = useCallback(() => {
    const engine = engineRef.current;
    const current = stateRef.current;
    if (!engine || !current.canPublish) return;
    const next = !current.muted;
    if (engine.updateChannelMediaOptions({ publishMicrophoneTrack: !next }) < 0)
      throw new Error('Couldn’t change the microphone.');
    setState(prev => ({ ...prev, muted: next }));
  }, []);
  const toggleSpeaker = useCallback(() => {
    const engine = engineRef.current;
    const next = !stateRef.current.speaker;
    if (engine && joined.current && engine.setEnableSpeakerphone(next) < 0)
      throw new Error('Couldn’t switch the audio output.');
    setState(prev => ({ ...prev, speaker: next }));
  }, []);
  const retry = useCallback(() => {
    autoRetries.current = 0;
    setAttempt(a => a + 1);
  }, []);

  return { ...state, toggleMute, toggleSpeaker, retry };
}
