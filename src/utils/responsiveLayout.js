export const BREAKPOINTS = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
};

export function getViewportMode(width) {
  if (typeof width !== 'number' || !Number.isFinite(width) || width < 0) {
    return 'desktop';
  }
  if (width < BREAKPOINTS.sm) return 'mobile';
  if (width < BREAKPOINTS.lg) return 'tablet';
  if (width < BREAKPOINTS.xl) return 'compact';
  return 'desktop';
}

export function isDrawerViewport(width) {
  if (typeof width !== 'number' || !Number.isFinite(width) || width < 0) {
    return false;
  }
  return width < BREAKPOINTS.lg;
}

export function getDefaultPanelVisibility(width) {
  if (typeof width !== 'number' || !Number.isFinite(width) || width < 0) {
    return { left: true, right: true };
  }
  if (width >= BREAKPOINTS.xl) {
    return { left: true, right: true };
  }
  if (width >= BREAKPOINTS.lg) {
    return { left: false, right: true };
  }
  return { left: false, right: false };
}
