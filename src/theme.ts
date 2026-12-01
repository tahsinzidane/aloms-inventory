export const colors = {
  background: '#F7F7F5',
  card: '#FFFFFF',
  text: '#111111',
  secondary: '#6B6B6B',
  border: '#E5E5E5',
  primaryButton: '#111111',
  primaryButtonText: '#FFFFFF',
  danger: '#C0392B',
  dangerSoft: '#FDECEA',
  muted: '#F0F0EE',
} as const;

export const radius = {
  sm: 12,
  md: 16,
  lg: 20,
} as const;

export const spacing = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 24,
} as const;

export const typography = {
  hero: { fontSize: 32, fontWeight: '700' as const },
  title: { fontSize: 18, fontWeight: '600' as const },
  body: { fontSize: 15, fontWeight: '400' as const },
  bodyBold: { fontSize: 15, fontWeight: '600' as const },
  small: { fontSize: 13, fontWeight: '400' as const },
  tiny: { fontSize: 12, fontWeight: '400' as const },
} as const;

export const layout = {
  inputHeight: 48,
  buttonHeight: 50,
  touchTarget: 44,
} as const;
