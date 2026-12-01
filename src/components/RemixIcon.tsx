import { StyleSheet, Text, type ColorValue } from 'react-native';
import { colors } from '@/theme';

/**
 * The Remix Icon glyphs the app uses (Remix Icon v4.9.1, Apache-2.0).
 * Codepoints are taken from the package's fonts/remixicon.css; the font itself
 * is loaded once in the root layout.
 */
const GLYPHS = {
  'home-5-line': '\uEE1F',
  'home-5-fill': '\uEE1E',
  'archive-2-line': '\uF3A6',
  'archive-2-fill': '\uF3A5',
  'file-list-3-line': '\uECEF',
  'file-list-3-fill': '\uECEE',
} as const;

export type RemixIconName = keyof typeof GLYPHS;

export function RemixIcon({
  name,
  size = 22,
  color = colors.text,
}: {
  name: RemixIconName;
  size?: number;
  color?: ColorValue;
}) {
  return (
    <Text
      allowFontScaling={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.icon, { fontSize: size, lineHeight: size + 2, color }]}
    >
      {GLYPHS[name]}
    </Text>
  );
}

const styles = StyleSheet.create({
  icon: { fontFamily: 'remixicon', textAlign: 'center', includeFontPadding: false },
});
