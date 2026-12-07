// Graphics quality: how hard the game works the graphics card. Phones start on Medium,
// computers on High. The choice is kept in the browser (localStorage) between visits.
//
//   pixelRatio  ─ how sharp the picture is (1 = one dot per screen pixel)
//   fps         ─ frame cap (0 = as fast as the screen allows); a cap saves battery
//   fogNear/Far ─ view distance: where the haze starts and where it hides everything
//   props       ─ extras that only look nice: mist banks and the small ground patches

export type QualityLevel = 'low' | 'medium' | 'high';

export interface Quality {
  pixelRatio: number;
  fps: number;
  fogNear: number;
  fogFar: number;
  props: boolean;
}

export const QUALITY_NAMES: Record<QualityLevel, string> = { low: 'Low', medium: 'Medium', high: 'High' };

export function qualitySettings(level: QualityLevel): Quality {
  const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  switch (level) {
    case 'low':
      return { pixelRatio: 1, fps: 30, fogNear: 25, fogFar: 110, props: false };
    case 'medium':
      return { pixelRatio: Math.min(dpr, 1.5), fps: 0, fogNear: 40, fogFar: 170, props: true };
    case 'high':
      return { pixelRatio: Math.min(dpr, 2), fps: 0, fogNear: 45, fogFar: 210, props: true };
  }
}

const KEY = 'makedo.quality';

export function loadQuality(): QualityLevel {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'low' || saved === 'medium' || saved === 'high') return saved;
  } catch {
    // Private browsing can block storage: fall through to the default.
  }
  return matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
}

export function saveQuality(level: QualityLevel) {
  try {
    localStorage.setItem(KEY, level);
  } catch {
    // Not saved, but still used for this visit.
  }
}
