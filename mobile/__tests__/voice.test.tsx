import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { AxiosError, type AxiosResponse } from 'axios';
import { api } from '../src/core';
import { classify, useVoice } from '../src/Voice';

jest.mock('../src/core', () => ({
  api: { post: jest.fn(), delete: jest.fn(() => Promise.resolve()) },
  explain: (e: { response?: { data?: { message?: string } } }) =>
    e?.response?.data?.message || 'Can’t reach Suno Live.',
}));

const mockEngine = {
  handler: {} as Record<string, (...args: unknown[]) => void>,
  initialize: jest.fn(() => 0),
  registerEventHandler: jest.fn((h: Record<string, (...args: unknown[]) => void>) => {
    mockEngine.handler = h;
  }),
  enableAudio: jest.fn(() => 0),
  setDefaultAudioRouteToSpeakerphone: jest.fn(() => 0),
  enableAudioVolumeIndication: jest.fn(() => 0),
  joinChannel: jest.fn(() => 0),
  setEnableSpeakerphone: jest.fn(() => 0),
  updateChannelMediaOptions: jest.fn(() => 0),
  renewToken: jest.fn(() => 0),
  leaveChannel: jest.fn(() => 0),
  release: jest.fn(),
};

jest.mock('react-native-agora', () => ({
  AudioScenarioType: { AudioScenarioChatroom: 5 },
  ChannelProfileType: { ChannelProfileLiveBroadcasting: 1 },
  ClientRoleType: { ClientRoleBroadcaster: 1, ClientRoleAudience: 2 },
  ConnectionStateType: {
    ConnectionStateConnected: 3,
    ConnectionStateReconnecting: 4,
    ConnectionStateFailed: 5,
  },
  ConnectionChangedReasonType: {
    ConnectionChangedJoinFailed: 1,
    ConnectionChangedBannedByServer: 3,
    ConnectionChangedInvalidAppId: 6,
    ConnectionChangedInvalidChannelName: 7,
    ConnectionChangedInvalidToken: 8,
    ConnectionChangedTokenExpired: 9,
    ConnectionChangedRejectedByServer: 10,
  },
  LocalAudioStreamState: { LocalAudioStreamStateFailed: 3 },
  LocalAudioStreamReason: { LocalAudioStreamReasonDeviceNoPermission: 2 },
  createAgoraRtcEngine: () => mockEngine,
}));

const post = api.post as jest.Mock;
const remove = api.delete as jest.Mock;

function httpError(status: number, data: object = {}) {
  return new AxiosError('failed', 'ERR_BAD_RESPONSE', undefined, undefined, {
    status,
    data,
  } as AxiosResponse);
}

const grant = (publisher = false, token = 'token-1') => ({
  data: { appId: 'a'.repeat(32), uid: 42, channel: 'c'.repeat(48), publisher, token },
});

type Voice = ReturnType<typeof useVoice>;
let voice: Voice;
function Probe(props: { id?: number; publish?: boolean; call?: boolean }) {
  voice = useVoice({
    id: props.id ?? 5,
    publish: props.publish ?? false,
    call: props.call,
    onTalking: () => undefined,
  });
  return null;
}

const flush = () =>
  act(async () => {
    for (let i = 0; i < 6; i++) await Promise.resolve();
  });

let root: ReactTestRenderer | undefined;
async function mount(props: Parameters<typeof Probe>[0] = {}) {
  await act(async () => {
    root = create(<Probe {...props} />);
  });
  await flush();
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockEngine.handler = {};
});
afterEach(async () => {
  if (root) await act(async () => root?.unmount());
  root = undefined;
  jest.useRealTimers();
});

describe('classify', () => {
  test('names the missing server settings and does not retry', () => {
    const v = classify(
      httpError(503, {
        code: 'voice_not_configured',
        problems: ['AGORA_ENABLED must be true', 'AGORA_APP_ID must be set'],
      }),
    );
    expect(v.message).toBe('Voice isn’t set up on the server yet.');
    expect(v.retryIn).toBe(false);
    expect(v.detail).toBe('AGORA_ENABLED must be true · AGORA_APP_ID must be set');
  });

  test('waits for the previous room to close before retrying', () => {
    const v = classify(httpError(409, { retry_after: 7, message: 'still closing' }));
    expect(v.message).toBe('still closing');
    expect(v.retryIn).toBe(7300);
  });

  test('backs off on network and server errors, capped at 15 seconds', () => {
    const offline = new AxiosError('Network Error', 'ERR_NETWORK');
    expect(classify(offline).retryIn).toBe(2000);
    expect(classify(httpError(500)).retryIn).toBe(2000);
    expect(classify(httpError(502), 3).retryIn).toBe(15000);
  });

  test('does not retry refusals such as a closed or forbidden room', () => {
    expect(classify(httpError(403, { message: 'no' })).retryIn).toBe(false);
    expect(classify(httpError(410, { message: 'ended' })).retryIn).toBe(false);
  });
});

describe('useVoice', () => {
  test('reports connected only after the SDK confirms the join', async () => {
    post.mockResolvedValue(grant(false));
    await mount();

    expect(post).toHaveBeenCalledWith('agora/5');
    expect(mockEngine.joinChannel).toHaveBeenCalledWith(
      'token-1',
      'c'.repeat(48),
      42,
      expect.objectContaining({ clientRoleType: 2, publishMicrophoneTrack: false }),
    );
    expect(voice.phase).toBe('joining');
    expect(mockEngine.setEnableSpeakerphone).not.toHaveBeenCalled();

    await act(async () => mockEngine.handler.onJoinChannelSuccess?.({}, 0));
    expect(voice.phase).toBe('connected');
    expect(voice.message).toBe('Voice connected');
    expect(mockEngine.setEnableSpeakerphone).toHaveBeenCalledWith(true);
  });

  test('a join that never completes fails instead of spinning forever', async () => {
    post.mockResolvedValue(grant(false));
    await mount();

    await act(async () => {
      jest.advanceTimersByTime(15000);
    });
    expect(voice.phase).toBe('failed');
    expect(voice.message).toMatch(/taking too long/);
    expect(voice.retriable).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(mockEngine.leaveChannel).toHaveBeenCalled();
    expect(mockEngine.release).toHaveBeenCalled();
  });

  test('an invalid token is reported and not retried automatically', async () => {
    post.mockResolvedValue(grant(false));
    await mount();
    await act(async () => mockEngine.handler.onJoinChannelSuccess?.({}, 0));

    await act(async () => mockEngine.handler.onConnectionStateChanged?.({}, 5, 8));
    expect(voice.phase).toBe('failed');
    expect(voice.message).toMatch(/AGORA_APP_CERTIFICATE/);
    expect(voice.retriable).toBe(false);

    await act(async () => {
      jest.advanceTimersByTime(60000);
    });
    await flush();
    expect(post).toHaveBeenCalledTimes(1);
  });

  test('a missing server setting fails without joining', async () => {
    post.mockRejectedValue(
      httpError(503, { code: 'voice_not_configured', problems: ['AGORA_ENABLED must be true'] }),
    );
    await mount();

    expect(voice.phase).toBe('failed');
    expect(voice.detail).toBe('AGORA_ENABLED must be true');
    expect(voice.retriable).toBe(false);
    expect(mockEngine.joinChannel).not.toHaveBeenCalled();
  });

  test('taking a seat switches role in place with a fresh token', async () => {
    post.mockResolvedValueOnce(grant(false)).mockResolvedValueOnce(grant(true, 'token-2'));
    await mount();
    await act(async () => mockEngine.handler.onJoinChannelSuccess?.({}, 0));

    await act(async () => root?.update(<Probe publish />));
    await flush();

    expect(mockEngine.joinChannel).toHaveBeenCalledTimes(1);
    expect(mockEngine.updateChannelMediaOptions).toHaveBeenCalledWith({
      token: 'token-2',
      clientRoleType: 1,
      publishMicrophoneTrack: false,
    });
    expect(voice.canPublish).toBe(true);
    expect(voice.muted).toBe(true);

    await act(async () => voice.toggleMute());
    expect(mockEngine.updateChannelMediaOptions).toHaveBeenLastCalledWith({
      publishMicrophoneTrack: true,
    });
    expect(voice.muted).toBe(false);
  });

  test('an expiring token is renewed without rejoining', async () => {
    post.mockResolvedValueOnce(grant(false)).mockResolvedValueOnce(grant(false, 'token-2'));
    await mount();
    await act(async () => mockEngine.handler.onJoinChannelSuccess?.({}, 0));

    await act(async () => mockEngine.handler.onTokenPrivilegeWillExpire?.({}, 'token-1'));
    await flush();
    expect(mockEngine.renewToken).toHaveBeenCalledWith('token-2');
    expect(mockEngine.joinChannel).toHaveBeenCalledTimes(1);
  });

  test('an expired connection rejoins with a fresh pass', async () => {
    post.mockResolvedValueOnce(grant(false)).mockResolvedValueOnce(grant(false, 'token-2'));
    await mount();
    await act(async () => mockEngine.handler.onJoinChannelSuccess?.({}, 0));

    await act(async () => mockEngine.handler.onConnectionStateChanged?.({}, 5, 9));
    expect(voice.phase).toBe('reconnecting');
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    await flush();
    expect(mockEngine.joinChannel).toHaveBeenCalledTimes(2);
    expect(mockEngine.joinChannel).toHaveBeenLastCalledWith(
      'token-2',
      expect.any(String),
      42,
      expect.any(Object),
    );
    expect(voice.phase).toBe('joining');
  });

  test('leaving releases the engine and the server grant', async () => {
    post.mockResolvedValue(grant(false));
    await mount();
    await act(async () => root?.unmount());
    root = undefined;

    expect(mockEngine.leaveChannel).toHaveBeenCalled();
    expect(mockEngine.release).toHaveBeenCalled();
    expect(remove).toHaveBeenCalledWith('agora/5');
  });
});
