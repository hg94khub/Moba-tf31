import type { HeroId } from './types';

export interface HeroPortraitSpec {
  href: string;
  width: number;
  height: number;
  viewBox: string;
  bg: string;
}

const ROSTER_SHEET = '/assets/aistudio/______________________________________a231f2ac.png';

export const HERO_PORTRAITS: Record<HeroId, HeroPortraitSpec> = {
  gunner: {
    href: ROSTER_SHEET,
    width: 1536,
    height: 1024,
    viewBox: '740 468 120 120',
    bg: '#10223b',
  },
  mage: {
    href: ROSTER_SHEET,
    width: 1536,
    height: 1024,
    viewBox: '898 468 120 120',
    bg: '#231642',
  },
  tank: {
    href: ROSTER_SHEET,
    width: 1536,
    height: 1024,
    viewBox: '1052 442 128 128',
    bg: '#262430',
  },
  wisp: {
    href: ROSTER_SHEET,
    width: 1536,
    height: 1024,
    viewBox: '1210 450 128 128',
    bg: '#0c2b4a',
  },
  blade: {
    href: ROSTER_SHEET,
    width: 1536,
    height: 1024,
    viewBox: '1370 450 124 124',
    bg: '#2a1219',
  },
};
