import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Product } from '@/types';
import { GIRA_PER_GOZ } from '@/types';
import { colors, radius } from '@/theme';
import { formatTaka } from '@/utils/currency';
import { formatQuantity, toGoz } from '@/utils/quantity';
import { Button } from './Button';
import { DualQuantityFields } from './DualQuantityFields';

export interface DraftItem {
  key: string;
  productId: string | null;
  productTitle: string;
  quantityGira: number;
  unit: Product['unit'];
  price: number;
}

export function QtyModal({
  visible,
  product,
  initialQty,
  max = Infinity,
  onClose,
  onAdd,
}: {
  visible: boolean;
  product: Product | null;
  /** Initial orderable quantity in Gira. */
  initialQty: number;
  /** Maximum orderable quantity in Gira. `Infinity` when stock is not tracked. */
  max?: number;
  onClose: () => void;
  onAdd: (quantityGira: number) => void;
}) {
  const limit = Number.isFinite(max) ? Math.max(0, max) : Infinity;
  const soldOut = limit <= 0;
  const [quantityGira, setQuantityGira] = useState(initialQty);
  const [inputError, setInputError] = useState<string | null>(null);
  const [wasVisible, setWasVisible] = useState(visible);

  // Reset the draft quantity when the modal opens (adjust state during render
  // instead of in an effect, which would cause a cascading render).
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      const capped = Math.max(1, Math.min(initialQty, Number.isFinite(limit) ? Math.max(1, limit) : Infinity));
      setQuantityGira(capped);
      setInputError(null);
    }
  }

  if (!product) return null;

  const invalid =
    inputError ??
    (quantityGira < 1
      ? 'Quantity must be at least 1 Gira.'
      : quantityGira > limit
        ? `Only ${formatQuantity(limit)} left in stock.`
        : null);

  const atMax = soldOut || (Number.isFinite(limit) && quantityGira >= limit);

  function step(delta: number) {
    setInputError(null);
    const next = Math.max(1, quantityGira + delta);
    setQuantityGira(Number.isFinite(limit) ? Math.min(next, Math.max(1, limit)) : next);
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{product.title}</Text>
          <Text style={styles.price}>
            Price {formatTaka(product.price)} / {product.unit}
          </Text>
          {Number.isFinite(limit) ? (
            <Text style={[styles.stockHint, soldOut && styles.stockOut]}>
              {soldOut ? 'Out of stock.' : `Only ${formatQuantity(limit)} left in stock.`}
            </Text>
          ) : null}
          <Text style={styles.label}>Quantity</Text>
          <DualQuantityFields
            key={visible ? 'open' : 'closed'}
            value={quantityGira}
            onChange={(value) => setQuantityGira(value ?? 0)}
            onErrorChange={setInputError}
            accessibilityPrefix="Order quantity"
          />
          <View style={styles.stepper}>
            <Pressable
              onPress={() => step(-1)}
              style={styles.stepBtn}
              accessibilityRole="button"
              accessibilityLabel="Decrease quantity by one Gira"
            >
              <Text style={styles.stepText}>−</Text>
            </Pressable>
            <Text style={styles.preview}>{formatQuantity(quantityGira)}</Text>
            <Pressable
              onPress={() => step(1)}
              disabled={atMax}
              style={[styles.stepBtn, atMax && styles.stepBtnDisabled]}
              accessibilityRole="button"
              accessibilityLabel="Increase quantity by one Gira"
            >
              <Text style={[styles.stepText, atMax && styles.stepTextDisabled]}>+</Text>
            </Pressable>
          </View>
          <Text style={styles.decimal}>
            = {toGoz(quantityGira).toLocaleString('en-US', { maximumFractionDigits: 4 })} Goz
          </Text>
          {invalid && !soldOut ? <Text style={styles.error}>{invalid}</Text> : null}
          <View style={styles.actions}>
            <Button title="Cancel" variant="secondary" onPress={onClose} style={styles.half} />
            <Button
              title="Add"
              disabled={soldOut || invalid != null}
              onPress={() => {
                onAdd(quantityGira);
                setQuantityGira(GIRA_PER_GOZ);
              }}
              style={styles.half}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 20 },
  title: { fontSize: 19, fontWeight: '700', color: colors.text },
  price: { fontSize: 14, color: colors.secondary, marginTop: 4 },
  stockHint: { fontSize: 13, color: colors.danger, fontWeight: '600', marginTop: 8 },
  stockOut: { textTransform: 'uppercase' },
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginTop: 18, marginBottom: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 4, gap: 12 },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnDisabled: { backgroundColor: colors.muted, opacity: 0.6 },
  stepText: { fontSize: 22, fontWeight: '600', color: colors.text },
  stepTextDisabled: { color: colors.secondary },
  preview: { fontSize: 15, fontWeight: '600', color: colors.text, minWidth: 120, textAlign: 'center' },
  decimal: { fontSize: 12, color: colors.secondary, textAlign: 'center', marginTop: 6 },
  error: { fontSize: 13, color: colors.danger, textAlign: 'center', marginTop: 8 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  half: { flex: 1 },
});
