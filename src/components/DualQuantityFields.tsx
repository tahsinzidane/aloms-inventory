import { useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius } from '@/theme';
import { parseQuantityParts, splitGira } from '@/utils/quantity';

/**
 * Two controlled numeric fields for Goz + Gira.
 *
 * `value` is canonical total Gira. Values typed into Gira above 15 are
 * immediately carried into Goz (18 Gira -> 1 Goz 2 Gira). Inputs are also
 * normalised on blur. The parent keeps the canonical value and can render
 * steppers/limits around this component.
 */
export function DualQuantityFields({
  value,
  onChange,
  allowEmpty = false,
  compact = false,
  disabled = false,
  error,
  onErrorChange,
  accessibilityPrefix = 'Quantity',
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  /** Both fields empty produce null (used for optional product stock). */
  allowEmpty?: boolean;
  compact?: boolean;
  disabled?: boolean;
  error?: string | null;
  onErrorChange?: (error: string | null) => void;
  accessibilityPrefix?: string;
}) {
  const initial = value == null ? { goz: '', gira: '' } : splitGira(value);
  const [gozText, setGozText] = useState(String(initial.goz));
  const [giraText, setGiraText] = useState(String(initial.gira));
  const [syncedValue, setSyncedValue] = useState<number | null>(value);
  const [localError, setLocalError] = useState<string | null>(null);
  const committed = useRef<number | null>(value);

  // A stepper or parent update changed the canonical value: mirror it. Values
  // produced by our own onChange are already in sync, so typing is not
  // rewritten mid-edit. Adjusting state during render (rather than in an
  // effect) keeps this to a single render pass.
  if (value !== syncedValue) {
    setSyncedValue(value);
    if (value == null) {
      setGozText('');
      setGiraText('');
    } else {
      const { goz, gira } = splitGira(value);
      setGozText(String(goz));
      setGiraText(String(gira));
    }
    setLocalError(null);
  }

  function updateError(next: string | null) {
    setLocalError(next);
    onErrorChange?.(next);
  }

  function commit(nextGozText: string, nextGiraText: string) {
    setGozText(nextGozText);
    setGiraText(nextGiraText);

    const parsed = parseQuantityParts(nextGozText, nextGiraText);
    if (parsed.error) {
      updateError(parsed.error);
      return;
    }
    if (parsed.totalGira == null) {
      if (allowEmpty) {
        updateError(null);
        committed.current = null;
        onChange(null);
      } else {
        updateError('Quantity must be at least 1 Gira.');
      }
      return;
    }

    updateError(null);
    const { goz, gira } = splitGira(parsed.totalGira);
    const typedGira = Number(nextGiraText.trim() || 0);

    // Carry excess Gira into Goz as soon as it is entered.
    if (typedGira >= 16) {
      setGozText(String(goz));
      setGiraText(String(gira));
    }

    committed.current = parsed.totalGira;
    onChange(parsed.totalGira);
  }

  function normaliseOnBlur() {
    const parsed = parseQuantityParts(gozText, giraText);
    if (parsed.error) {
      updateError(parsed.error);
      return;
    }
    if (parsed.totalGira == null) {
      if (allowEmpty) {
        onChange(null);
      } else {
        updateError('Quantity must be at least 1 Gira.');
      }
      return;
    }
    const { goz, gira } = splitGira(parsed.totalGira);
    setGozText(String(goz));
    setGiraText(String(gira));
    updateError(null);
    if (parsed.totalGira !== committed.current) {
      committed.current = parsed.totalGira;
      onChange(parsed.totalGira);
    }
  }

  return (
    <View style={compact ? styles.compactWrap : styles.wrap}>
      <View style={styles.row}>
        <View style={styles.field}>
          <Text style={styles.label}>Goz</Text>
          <TextInput
            value={gozText}
            onChangeText={(text) => commit(text, giraText)}
            onBlur={normaliseOnBlur}
            editable={!disabled}
            keyboardType="number-pad"
            inputMode="numeric"
            selectTextOnFocus
            placeholder="0"
            placeholderTextColor={colors.secondary}
            style={[styles.input, compact && styles.inputCompact, error || localError ? styles.inputError : null]}
            accessibilityLabel={`${accessibilityPrefix} in Goz`}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Gira</Text>
          <TextInput
            value={giraText}
            onChangeText={(text) => commit(gozText, text)}
            onBlur={normaliseOnBlur}
            editable={!disabled}
            keyboardType="number-pad"
            inputMode="numeric"
            selectTextOnFocus
            placeholder="0"
            placeholderTextColor={colors.secondary}
            style={[styles.input, compact && styles.inputCompact, error || localError ? styles.inputError : null]}
            accessibilityLabel={`${accessibilityPrefix} in Gira`}
          />
        </View>
      </View>
      {error || localError ? <Text style={styles.error}>{error ?? localError}</Text> : null}
      {!compact ? <Text style={styles.hint}>1 Goz = 16 Gira</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 14 },
  compactWrap: { marginTop: 8 },
  row: { flexDirection: 'row', gap: 10 },
  field: { flex: 1 },
  label: { fontSize: 12, fontWeight: '600', color: colors.secondary, marginBottom: 4 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    fontSize: 16,
    color: colors.text,
  },
  inputCompact: {
    minHeight: 40,
    fontSize: 15,
    paddingHorizontal: 8,
  },
  inputError: { borderColor: colors.danger },
  error: { marginTop: 6, fontSize: 13, color: colors.danger },
  hint: { marginTop: 6, fontSize: 12, color: colors.secondary },
});
