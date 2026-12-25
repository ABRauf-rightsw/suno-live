import { gap, grid, layout } from '../src/layout';
import { seatNumbers } from '../src/seats';

test.each([280, 320, 360, 390, 412, 480, 540, 600, 720, 840, 1024, 1280, 1600])(
  'keeps cells inside a %i dp window',
  width => {
    for (const scale of [0.85, 1, 1.3, 1.6, 2]) {
      for (const insets of [0, 48]) {
        const safe = width - insets;
        const { gutter, maxContent, showLabels } = layout(safe, scale);
        const usable = Math.min(safe, maxContent) - gutter * 2;
        if (showLabels) expect(safe / 5).toBeGreaterThanOrEqual(67 * scale);
        for (const seats of [4, 8, 12, 16, 20]) {
          const { columns, item } = grid(
            usable,
            70,
            seats === 20 ? 5 : 4,
            scale,
          );
          expect(columns * item + (columns - 1) * gap).toBeLessThanOrEqual(
            usable,
          );
          expect(item).toBeGreaterThanOrEqual(48);
          const rows = seatNumbers(seats).map((_, i) =>
            [Math.floor(i / columns), i % columns].join('/'),
          );
          expect(new Set(rows).size).toBe(seats);
        }
        for (const min of [240, 305, 318]) {
          const { columns, item } = grid(usable, min, 3, scale);
          expect(item * columns + gap * (columns - 1)).toBeLessThanOrEqual(
            usable,
          );
          if (columns > 1)
            expect(item).toBeGreaterThanOrEqual(
              Math.floor(min * Math.max(1, scale)),
            );
        }
      }
    }
  },
);
test('reflows after resizing and with large type', () => {
  expect(grid(320, 70, 4, 1).columns).toBe(4);
  expect(grid(320, 70, 4, 2).columns).toBe(2);
  expect(grid(270, 305, 3, 1).columns).toBe(1);
  expect(grid(720, 305, 3, 1).columns).toBe(2);
  expect(layout(320, 2).showLabels).toBe(false);
  expect(layout(390, 1).heroInline).toBe(true);
  expect(layout(390, 2).heroInline).toBe(false);
});
