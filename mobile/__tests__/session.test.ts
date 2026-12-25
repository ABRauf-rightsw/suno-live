import * as Keychain from 'react-native-keychain';
import { api, cache, state, useSession } from '../src/core';

jest.mock('react-native-config', () => ({}));
jest.mock('pusher-js', () => jest.fn());
jest.mock('react-native-keychain', () => ({
  resetGenericPassword: jest.fn().mockResolvedValue(true),
}));

beforeEach(() => {
  jest.clearAllMocks();
  state({ token: 'current', active: 8, online: true, mini: true });
  cache.setQueryData(['profile'], { id: 1 });
});
afterEach(() => cache.clear());

function failRequest(status: number, switchAccount = false) {
  return api.get('profile', {
    adapter: async config => {
      if (switchAccount) state({ token: 'replacement' });
      throw { isAxiosError: true, config, response: { status } };
    },
  });
}

test('a revoked session clears private data and closes the active room', async () => {
  await expect(failRequest(401)).rejects.toBeDefined();
  expect(useSession.getState()).toMatchObject({
    token: '',
    active: undefined,
    online: false,
    mini: false,
  });
  expect(cache.getQueryData(['profile'])).toBeUndefined();
  expect(Keychain.resetGenericPassword).toHaveBeenCalledTimes(1);
});

test('a late response cannot sign out the next account', async () => {
  await expect(failRequest(401, true)).rejects.toBeDefined();
  expect(useSession.getState().token).toBe('replacement');
  expect(Keychain.resetGenericPassword).not.toHaveBeenCalled();
});

test('permission denial leaves a valid session intact', async () => {
  await expect(failRequest(403)).rejects.toBeDefined();
  expect(useSession.getState().token).toBe('current');
  expect(Keychain.resetGenericPassword).not.toHaveBeenCalled();
});
