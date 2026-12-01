import { Pressable, StyleSheet, Text, View } from 'react-native';
import { UNITS, type ProductUnit } from '@/types';
import { colors, radius } from '@/theme';

/**
 * Goz is the base unit used for pricing. Gira is the 1/16 sub-unit and is
 * handled by quantity fields, not by the unit picker.
 */
export function UnitPicker({ value, onChange }: { value: ProductUnit; onChange: (u: ProductUnit) => void }) {
  return (
    <View>
      <Text style={styles.label}>Unit</Text>
      <View style={styles.row}>
        {UNITS.map((u) => {
          const active = u.value === value;
          return (
            <Pressable
              key={u.value}
              onPress={() => onChange(u.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.opt, active && styles.optActive]}
            >
              <Text style={[styles.optText, active && styles.optTextActive]}>{u.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 6 },
  row: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  opt: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optActive: { backgroundColor: colors.text, borderColor: colors.text },
  optText: { fontSize: 15, color: colors.text, fontWeight: '500' },
  optTextActive: { color: '#fff', fontWeight: '600' },
});
