export function seatNumbers(count: number) {
  if (![4, 8, 12, 16, 20].includes(count)) return [];
  return Array.from({ length: count }, (_, i) => i + 1);
}
