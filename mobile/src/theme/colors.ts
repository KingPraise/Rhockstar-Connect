export const colors = {
  // Backgrounds
  bg: '#060916',
  bgDeep: '#040611',
  surface: '#0f172a',
  card: '#131c31',
  cardElevated: '#19243e',
  input: '#0b1224',

  // Borders
  border: 'rgba(255, 255, 255, 0.08)',
  borderStrong: 'rgba(255, 255, 255, 0.14)',
  borderBrand: 'rgba(168, 85, 247, 0.35)',

  // Text
  text: '#f8fafc',
  textSecondary: '#cbd5e1',
  textMuted: '#94a3b8',
  textDim: '#64748b',

  // Brand & Accents
  brand: '#8b5cf6',
  brandBright: '#a855f7',
  brandDark: '#7c3aed',
  brandSoft: 'rgba(139, 92, 246, 0.16)',

  cyan: '#38bdf8',
  cyanSoft: 'rgba(56, 189, 248, 0.14)',

  rose: '#f43f5e',
  roseSoft: 'rgba(244, 63, 94, 0.16)',

  emerald: '#10b981',
  emeraldSoft: 'rgba(16, 185, 129, 0.15)',

  amber: '#f59e0b',
  amberSoft: 'rgba(245, 158, 11, 0.16)',

  white: '#ffffff',
  black: '#000000',
  overlay: 'rgba(2, 6, 23, 0.82)',
} as const;

export const gradients = {
  brand: ['#7c3aed', '#a855f7'] as const,
  brandCyan: ['#7c3aed', '#a855f7', '#38bdf8'] as const,
  dating: ['#e11d48', '#a855f7'] as const,
  surface: ['#0f172a', '#060916'] as const,
  card: ['#162039', '#0f172a'] as const,
  splash: ['#120e2e', '#090d1f', '#040611'] as const,
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  full: 999,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
};
