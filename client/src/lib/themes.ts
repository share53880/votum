export type ThemeId = 'lavender' | 'mist' | 'sage' | 'apricot' | 'stone';

export interface ThemeConfig {
  id: ThemeId;
  preview: [string, string, string]; // dark, light, accent swatches
  fontClass: string;
}

export const themes: Record<ThemeId, ThemeConfig> = {
  lavender: {
    id: 'lavender',
    preview: ['#d8cee8', '#eeeaf4', '#7e679d'],
    fontClass: 'font-serif',
  },
  mist: {
    id: 'mist',
    preview: ['#d1d8e5', '#edf0f5', '#627493'],
    fontClass: 'font-sans',
  },
  sage: {
    id: 'sage',
    preview: ['#d2dfd1', '#ebf0e9', '#607b64'],
    fontClass: 'font-sans',
  },
  apricot: {
    id: 'apricot',
    preview: ['#ead8cb', '#f3ebe5', '#9d6d55'],
    fontClass: 'font-sans',
  },
  stone: {
    id: 'stone',
    preview: ['#ddd9d4', '#efedea', '#756e68'],
    fontClass: 'font-sans',
  },
};

export const THEME_IDS = Object.keys(themes) as ThemeId[];
