import { adultCutoff, dateMask, iso, parseDate } from '../src/DateField';
import { effectFor } from '../src/room/GiftShow';

jest.mock('react-native-config', () => ({}));
jest.mock('pusher-js', () => jest.fn());
jest.mock('react-native-keychain', () => ({}));
jest.mock('lottie-react-native', () => 'LottieView');

test('birth dates can be typed with a mask and must be real days', () => {
  expect(dateMask('19990215')).toBe('1999-02-15');
  expect(dateMask('1999-0')).toBe('1999-0');
  expect(dateMask('abc2001x07y04z99')).toBe('2001-07-04');
  expect(parseDate('2001-02-29')).toBeUndefined();
  expect(parseDate('2000-02-29') && iso(parseDate('2000-02-29')!)).toBe('2000-02-29');
  expect(parseDate('2000-2-9')).toBeUndefined();
});

test('the calendar stops at the 18th birthday', () => {
  expect(iso(adultCutoff(18, new Date(2026, 11, 26)))).toBe('2008-12-26');
});

test('built-in gift scenes follow the gift, unless the admin chose one', () => {
  expect(effectFor('Jet')).toBe('fly');
  expect(effectFor('Rocket')).toBe('fly');
  expect(effectFor('Train')).toBe('drive');
  expect(effectFor('Sports Car')).toBe('drive');
  expect(effectFor('Lion')).toBe('pounce');
  expect(effectFor('Cat')).toBe('pounce');
  expect(effectFor('Rose')).toBe('rain');
  expect(effectFor('Crown')).toBe('burst');
  expect(effectFor('Crown', 'fly')).toBe('fly');
});
