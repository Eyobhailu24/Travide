export function pageAtOffset(offset: number, stride: number, count: number) {
  if (
    !Number.isFinite(offset) ||
    !Number.isFinite(stride) ||
    stride <= 0 ||
    count <= 0
  )
    return 0;
  return Math.max(0, Math.min(count - 1, Math.round(offset / stride)));
}

export function sponsorDots(active: number, count: number) {
  if (count <= 1) return [];
  const shown = Math.min(7, count);
  const start = Math.max(
    0,
    Math.min(count - shown, active - Math.floor(shown / 2)),
  );
  return Array.from({ length: shown }, (_, index) => {
    const page = start + index;
    return {
      page,
      selected: page === active,
      small:
        (index === 0 && start > 0) ||
        (index === shown - 1 && start + shown < count),
    };
  });
}
