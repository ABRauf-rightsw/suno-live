export const gap = 10;
export function layout(width: number, scale: number) {
  const gutter = width < 360 ? 14 : width < 600 ? 20 : 28;
  return {
    gutter,
    showLabels: width >= 335 * Math.max(1, scale),
    maxContent: 960,
    heroInline: width >= 350 * Math.max(1, scale),
  };
}
export function grid(
  width: number,
  minSize: number,
  maxColumns: number,
  scale: number,
) {
  const min = minSize * Math.max(1, scale);
  const columns = Math.max(
    1,
    Math.min(maxColumns, Math.floor((width + gap) / (min + gap))),
  );
  return {
    columns,
    item: Math.max(0, Math.floor((width - gap * (columns - 1)) / columns)),
  };
}
