/* global jest */
jest.mock('react-native-reanimated', () => {
  const mock = require('react-native-reanimated/lib/module/mock');
  // The mock re-exports `css` from the real entry, which is not loaded in Jest.
  const css = {
    keyframes: frames => frames,
    create: styles => styles,
  };
  return { ...mock, css, default: { ...mock.default, css } };
});
jest.mock('react-native-worklets', () =>
  require('react-native-worklets/lib/module/mock'),
);
jest.mock('react-native-keyboard-controller', () =>
  require('react-native-keyboard-controller/jest'),
);
jest.mock('react-native-video', () => 'Video');
