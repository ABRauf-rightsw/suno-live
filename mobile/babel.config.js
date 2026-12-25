module.exports = {
  presets: ['module:@react-native/babel-preset'],
  // Must stay last: compiles Reanimated worklets for the UI thread.
  plugins: ['react-native-worklets/plugin'],
};
