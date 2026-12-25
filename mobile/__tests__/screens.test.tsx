import React from 'react';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { Home, Explore, Create, Messages, Profile, Stage } from '../src/social';
import { Person } from '../src/core';

jest.setTimeout(45000);
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
  useIsFocused: () => true,
}));
jest.mock('@react-native-documents/picker', () => ({}));
jest.mock('react-native-config', () => ({}));
jest.mock('lottie-react-native', () => 'Lottie');
jest.mock('@react-native-firebase/app', () => ({}));
jest.mock('@react-native-firebase/messaging', () => ({}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'SafeAreaView',
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../src/Voice', () => ({
  openSettings: jest.fn(),
  useVoice: () => ({
    phase: 'connected',
    message: 'Voice connected',
    retriable: false,
    canPublish: true,
    muted: true,
    speaker: true,
    micBlocked: false,
    toggleMute: jest.fn(),
    toggleSpeaker: jest.fn(),
    retry: jest.fn(),
  }),
}));
jest.mock('../src/core', () => ({
  useSession: (selector: (s: object) => unknown) =>
    selector({ token: 'local', online: true }),
  useData: (path: string) => ({
    data:
      mockResponses[path] ??
      (path.startsWith('users?') || path.startsWith('rooms?')
        ? { data: [] }
        : undefined),
  }),
}));
const member: Person = {
  id: 1,
  name: 'A long member name for testing',
  username: 'test',
  country: 'PK',
  suno_id: 12345678,
  verified: true,
  show_gender: false,
};
const mockResponses: Record<string, unknown> = {
  spotlight: {
    countries: [{ code: 'PK', name: 'Pakistan', rooms: 12 }],
    sections: [],
    agencies: [{ id: 3, name: 'Star Studio', country: 'PK', owner: 'Owner', hosts: 2, score: 5400 }],
    hosts: [
      { id: 7, name: 'Live host', username: 'host', country: 'PK', suno_id: 1, verified: true, show_gender: false, agency_id: 3, score: 900, online: true, live: { id: 1, name: 'Room', private: false } },
    ],
  },
  relationships: [],
  friends: [],
  events: [],
  rankings: [],
  categories: ['Music', 'Community'],
  countries: [],
  'rooms/1': {
    locks: [4],
    room: {
      kind: 'room',
      id: 1,
      name: 'Music',
      owner: member,
      owner_id: 1,
      seats: 20,
      members: [{ user_id: 1, user: member, seat: 1 }],
    },
    messages: [],
  },
};
test.each([
  ['Home', <Home user={member} />],
  ['Explore', <Explore user={member} />],
  ['Create', <Create />],
  ['Messages', <Messages user={member} />],
  ['Profile', <Profile user={member} />],
  ['Stage', <Stage id={1} user={member} />],
] as const)(
  '%s renders without bare text in native views',
  async (name, element) => {
    let screen!: ReactTestRenderer;
    await act(async () => {
      screen = create(element);
    });
    const bare = screen.root.findAll(
      n =>
        typeof n.type === 'string' &&
        String(n.type).includes('View') &&
        n.children.some(c => typeof c === 'string'),
    );
    expect(bare.length).toBe(0);
    if (name === 'Stage')
      expect(
        new Set(
          screen.root
            .findAll(n => n.props.accessibilityLabel?.startsWith('Seat '))
            .map(n => n.props.accessibilityLabel),
        ).size,
      ).toBe(20);
    await act(async () => screen.unmount());
  },
);

test.each([
  ['Saved rooms', <Home user={member} />, 'Saved'],
  ['Pinned conversations', <Messages user={member} />, 'Pinned'],
  ['Unread conversations', <Messages user={member} />, 'Unread'],
  ['Chat history', <Stage id={1} user={member} />, 'Search messages'],
] as const)('%s is available', async (_, element, label) => {
  let screen!: ReactTestRenderer;
  await act(async () => {
    screen = create(element);
  });
  expect(
    screen.root.findAll(
      n => n.props.children === label || n.props.accessibilityLabel === label,
    ).length,
  ).toBeGreaterThan(0);
  await act(async () => screen.unmount());
});
