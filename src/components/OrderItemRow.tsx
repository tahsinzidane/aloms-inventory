import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { OrderItem } from '@/types';
import { colors } from '@/theme';
import { formatTaka } from '@/utils/currency';
import { calcItemTotal } from '@/utils/price';
import { formatQuantity } from '@/utils/quantity';
import { DualQuantityFields } from './DualQuantityFields';

export function OrderItemRow({
  item,
  editable,
  max,
  onChangeQty,
  onChangeQtyTo,
  onRemove,
}: {
  item: OrderItem;
  editable?: boolean;
  /** Highest quantity this line may be set to in Gira (its current quantity + remaining stock). */
  max?: number;
  /** Step by one Gira (negative to decrease). */
  onChangeQty?: (delta: number) => void;
  onChangeQtyTo?: (quantityGira: number) => void;
  onRemove?: () => void;
}) {
  const total = calcItemTotal(item.quantityGira, item.price);
  const atMin = item.quantityGira <= 1;
  const atMax = max != null && item.quantityGira >= max;

  return (
    <View style={styles.wrap}>
      <View style={styles.main}>
        <Text style={styles.title}>{item.productTitle}</Text>
        <Text style={styles.line}>
          {formatQuantity(item.quantityGira)} × {formatTaka(item.price)} / {item.unit}
        </Text>
        {editable ? (
          <>
            <DualQuantityFields
              value={item.quantityGira}
              onChange={(value) => {
                if (value != null) onChangeQtyTo?.(value);
              }}
              compact
              accessibilityPrefix={`Quantity for ${item.productTitle}`}
            />
            <View style={styles.stepper}>
              <Pressable
                onPress={() => onChangeQty?.(-1)}
                disabled={atMin}
                hitSlop={8}
                style={[styles.stepBtn, atMin && styles.stepBtnDisabled]}
                accessibilityRole="button"
                accessibilityLabel="Decrease quantity by one Gira"
              >
                <Text style={[styles.stepText, atMin && styles.stepTextDisabled]}>−</Text>
              </Pressable>
              <Text style={styles.preview}>{formatQuantity(item.quantityGira)}</Text>
              <Pressable
                onPress={() => onChangeQty?.(1)}
                disabled={atMax}
                hitSlop={8}
                style={[styles.stepBtn, atMax && styles.stepBtnDisabled]}
                accessibilityRole="button"
                accessibilityLabel="Increase quantity by one Gira"
              >
                <Text style={[styles.stepText, atMax && styles.stepTextDisabled]}>+</Text>
              </Pressable>
              <Pressable onPress={onRemove} hitSlop={8} accessibilityRole="button" accessibilityLabel="Remove item">
                <Text style={styles.remove}>Remove</Text>
              </Pressable>
            </View>
          </>
        ) : null}
      </View>
      <Text style={styles.total}>{formatTaka(total)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  main: { flex: 1 },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  line: { fontSize: 13, color: colors.secondary, marginTop: 4 },
  total: { fontSize: 15, fontWeight: '700', color: colors.text, marginLeft: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 8 },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  stepBtnDisabled: { backgroundColor: colors.muted, opacity: 0.6 },
  stepText: { fontSize: 18, fontWeight: '600', color: colors.text },
  stepTextDisabled: { color: colors.secondary },
  preview: { fontSize: 13, fontWeight: '600', color: colors.text, minWidth: 100, textAlign: 'center' },
  remove: { fontSize: 13, color: colors.danger, marginLeft: 4, fontWeight: '600' },
});
