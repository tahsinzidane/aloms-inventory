import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Product } from '@/types';
import { colors, radius } from '@/theme';
import { formatTaka } from '@/utils/currency';
import { formatQuantity } from '@/utils/quantity';
import { LOW_STOCK_THRESHOLD_GIRA } from '@/utils/stock';
import { SearchBar } from './SearchBar';

export function ProductPickerModal({
  visible,
  products,
  availableById,
  onClose,
  onSelect,
}: {
  visible: boolean;
  products: Product[];
  /** Remaining orderable quantity per product id, in Gira. Missing = unlimited (untracked stock). */
  availableById?: Record<string, number>;
  onClose: () => void;
  onSelect: (p: Product) => void;
}) {
  const [q, setQ] = useState('');
  const filtered = products.filter((p) => p.title.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Add Product</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button">
            <Text style={styles.close}>Close</Text>
          </Pressable>
        </View>
        <SearchBar value={q} onChange={setQ} placeholder="Search products..." />
        <FlatList
          data={filtered}
          keyExtractor={(p) => p.id}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const available = availableById?.[item.id];
            const out = available != null && available <= 0;
            const low = available != null && available > 0 && available <= LOW_STOCK_THRESHOLD_GIRA;
            return (
              <Pressable
                onPress={() => onSelect(item)}
                disabled={out}
                style={[styles.row, out && styles.rowDisabled]}
                accessibilityRole="button"
                accessibilityState={{ disabled: out }}
              >
                <Text style={styles.name}>{item.title}</Text>
                <Text style={styles.price}>
                  {formatTaka(item.price)} / {item.unit}
                </Text>
                {available != null ? (
                  <Text style={[styles.stock, out && styles.stockOut, low && styles.stockLow]}>
                    {out ? 'Out of stock' : `${formatQuantity(available)} left`}
                  </Text>
                ) : null}
              </Pressable>
            );
          }}
          ListEmptyComponent={<Text style={styles.empty}>No products found. Add products in Catalog first.</Text>}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: 16, paddingTop: 56 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 20, fontWeight: '700', color: colors.text },
  close: { fontSize: 15, fontWeight: '600', color: colors.secondary },
  row: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 14,
    marginBottom: 10,
  },
  rowDisabled: { backgroundColor: colors.dangerSoft, borderColor: colors.danger, opacity: 0.7 },
  name: { fontSize: 16, fontWeight: '600', color: colors.text },
  price: { fontSize: 13, color: colors.secondary, marginTop: 4 },
  stock: { fontSize: 13, color: colors.secondary, marginTop: 4, fontWeight: '600' },
  stockLow: { color: colors.danger },
  stockOut: { color: colors.danger, textTransform: 'uppercase' },
  empty: { textAlign: 'center', color: colors.secondary, marginTop: 32, fontSize: 14 },
});
