import { seatNumbers } from '../src/seats';
test.each([4, 8, 12, 16, 20])('renders %i unique numbered seats', count => {
  const seats = seatNumbers(count);
  expect(new Set(seats).size).toBe(count);
  expect(seats[0]).toBe(1);
  expect(seats[count - 1]).toBe(count);
});
test('invalid layouts stay hidden', () => expect(seatNumbers(21)).toEqual([]));
