// Pure viewport/device check shared by the overlay and tests.
export interface ViewportInfo {
  width: number;
  coarsePointer?: boolean;
  maxTouchPoints?: number;
}

/** Narrow viewport, or a small touch/coarse-pointer screen, counts as mobile. */
export function isMobileDevice(info: ViewportInfo): boolean {
  if (!Number.isFinite(info.width) || info.width <= 0) return false;
  if (info.width <= 767) return true;
  return Boolean(info.coarsePointer) && (info.maxTouchPoints ?? 0) > 0 && info.width <= 1024;
}
