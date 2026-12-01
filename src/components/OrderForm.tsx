import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { OrderItem, Product } from '@/types';
import { GIRA_PER_GOZ } from '@/types';
import type { OrderItemInput } from '@/db/orders';
import { colors, radius, spacing } from '@/theme';
import { formatTaka } from '@/utils/currency';
import { calcOrderTotal } from '@/utils/price';
import { formatQuantity } from '@/utils/quantity';
import { TextField } from '@/components/TextField';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { OrderItemRow } from '@/components/OrderItemRow';
import { ProductPickerModal } from '@/components/ProductPickerModal';
import { QtyModal, type DraftItem } from '@/components/QtyModal';

export function OrderForm({
  initialShop = '',
  initialLocation = '',
  initialPhone = '',
  initialItems = [],
  catalog,
  submitLabel,
  onSubmit,
}: {
  initialShop?: string;
  initialLocation?: string;
  initialPhone?: string;
  initialItems?: OrderItemInput[];
  catalog: Product[];
  submitLabel: string;
  onSubmit: (data: { shopName: string; location: string; phone: string | null; items: OrderItemInput[] }) => Promise<void>;
}) {
  const [shopName, setShopName] = useState(initialShop);
  const [location, setLocation] = useState(initialLocation);
  const [phone, setPhone] = useState(initialPhone);
  const [items, setItems] = useState<DraftItem[]>(
    initialItems.map((i, idx) => ({ ...i, key: `init-${idx}` })),
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pending, setPending] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const total = calcOrderTotal(items);

  // Quantities that were already deducted from stock when this order was saved.
  const initialQtyByProduct = useMemo(() => {
    const map: Record<string, number> = {};
    for (const i of initialItems) {
      if (i.productId) map[i.productId] = (map[i.productId] ?? 0) + i.quantityGira;
    }
    return map;
  }, [initialItems]);

  // Total stock available to this order in Gira (current stock + whatever it already consumed).
  const totalAvailableById = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of catalog) {
      if (p.stockGira == null) continue;
      map[p.id] = p.stockGira + (initialQtyByProduct[p.id] ?? 0);
    }
    return map;
  }, [catalog, initialQtyByProduct]);

  // What can still be added right now (total minus what the draft already uses).
  const availableById = useMemo(() => {
    const used = new Map<string, number>();
    for (const i of items) {
      if (i.productId) used.set(i.productId, (used.get(i.productId) ?? 0) + i.quantityGira);
    }
    const map: Record<string, number> = {};
    for (const [productId, totalAvailable] of Object.entries(totalAvailableById)) {
      map[productId] = Math.max(0, totalAvailable - (used.get(productId) ?? 0));
    }
    return map;
  }, [totalAvailableById, items]);

  function addWithQty(quantityGira: number) {
    if (!pending) return;
    const available = availableById[pending.id];
    if (available != null && quantityGira > available) {
      setError(`Only ${formatQuantity(available)} of ${pending.title} left in stock.`);
      return;
    }
    setError(null);
    setItems((prev) => [
      ...prev,
      {
        key: `${pending.id}-${Date.now()}`,
        productId: pending.id,
        productTitle: pending.title,
        quantityGira,
        unit: pending.unit,
        price: pending.price,
      },
    ]);
    setPending(null);
  }

  function changeQty(key: string, delta: number) {
    const item = items.find((i) => i.key === key);
    if (!item) return;
    if (delta > 0) {
      const available = item.productId ? availableById[item.productId] : undefined;
      // `available` is the headroom left after this draft's current quantity,
      // so only the increment itself needs to fit.
      if (available != null && delta > available) {
        setError(`Only ${formatQuantity(available)} more of ${item.productTitle} can be added.`);
        return;
      }
    }
    setError(null);
    setItems((prev) =>
      prev.map((i) =>
        i.key === key ? { ...i, quantityGira: Math.max(1, i.quantityGira + delta) } : i,
      ),
    );
  }

  /** Highest quantity a line may hold in Gira: what it already uses plus remaining stock. */
  function maxFor(item: DraftItem): number | undefined {
    if (!item.productId) return undefined;
    const available = availableById[item.productId];
    return available == null ? undefined : item.quantityGira + available;
  }

  /** Direct numeric entry from the line's inputs. Mirrors the stepper's limits. */
  function changeQtyTo(key: string, quantityGira: number) {
    const item = items.find((i) => i.key === key);
    if (!item) return;
    if (!(quantityGira >= 1)) {
      setError('Quantity must be at least 1 Gira.');
      return;
    }
    const max = maxFor(item);
    if (max != null && quantityGira > max) {
      setError(`Only ${formatQuantity(max)} of ${item.productTitle} available.`);
      return;
    }
    setError(null);
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, quantityGira } : i)));
  }

  async function save() {
    if (items.length === 0) {
      setError('Add at least one product to the order.');
      return;
    }
    if (items.some((i) => !(i.quantityGira > 0))) {
      setError('Product quantities must be greater than 0.');
      return;
    }
    const requested = new Map<string, { qtyGira: number; title: string }>();
    for (const item of items) {
      if (!item.productId) continue;
      const current = requested.get(item.productId);
      if (current) current.qtyGira += item.quantityGira;
      else requested.set(item.productId, { qtyGira: item.quantityGira, title: item.productTitle });
    }
    for (const [productId, request] of requested) {
      const available = totalAvailableById[productId];
      if (available != null && request.qtyGira > available) {
        setError(`Only ${formatQuantity(available)} of ${request.title} left in stock.`);
        return;
      }
    }
    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        shopName: shopName.trim(),
        location: location.trim(),
        phone: phone.trim() || null,
        items: items.map((i) => ({
          productId: i.productId,
          productTitle: i.productTitle,
          quantityGira: i.quantityGira,
          unit: i.unit,
          price: i.price,
        })),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the order.');
    } finally {
      setSaving(false);
    }
  }

  const rows = items.map((draft) => {
    const item: OrderItem = {
      id: draft.key,
      orderId: '',
      productId: draft.productId,
      productTitle: draft.productTitle,
      quantityGira: draft.quantityGira,
      unit: draft.unit,
      price: draft.price,
      catalogUnit: null,
      catalogPrice: null,
      createdAt: '',
    };
    return { draft, item, max: maxFor(draft) };
  });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <TextField
          label="Customer Name (optional)"
          value={shopName}
          onChangeText={setShopName}
          placeholder="e.g. Abdul Rahman"
        />
        <TextField
          label="Address (optional)"
          value={location}
          onChangeText={setLocation}
          placeholder="e.g. 12 Station Road, Kushtia"
        />
        <TextField
          label="Phone Number (optional)"
          value={phone}
          onChangeText={setPhone}
          placeholder="01XXXXXXXXX"
          keyboardType="phone-pad"
        />

        <Text style={styles.section}>Products</Text>
        <Card>
          {rows.length === 0 ? (
            <Text style={styles.muted}>No products added yet.</Text>
          ) : (
            rows.map(({ draft, item, max }) => (
              <OrderItemRow
                key={item.id}
                item={item}
                editable
                max={max}
                onChangeQty={(d) => changeQty(draft.key, d)}
                onChangeQtyTo={(quantityGira) => changeQtyTo(draft.key, quantityGira)}
                onRemove={() => setItems((prev) => prev.filter((i) => i.key !== draft.key))}
              />
            ))
          )}
          <View style={styles.divider} />
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatTaka(total)}</Text>
          </View>
        </Card>

        <Pressable onPress={() => setPickerOpen(true)} style={styles.addBtn} accessibilityRole="button">
          <Text style={styles.addText}>+ Add Product</Text>
        </Pressable>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button title={saving ? 'Saving...' : submitLabel} onPress={save} disabled={saving} />
      </ScrollView>

      <ProductPickerModal
        visible={pickerOpen}
        products={catalog}
        availableById={availableById}
        onClose={() => setPickerOpen(false)}
        onSelect={(p) => {
          setPickerOpen(false);
          setPending(p);
        }}
      />
      <QtyModal
        visible={pending != null}
        product={pending}
        initialQty={GIRA_PER_GOZ}
        max={pending ? (availableById[pending.id] ?? Infinity) : Infinity}
        onClose={() => setPending(null)}
        onAdd={addWithQty}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: 40 },
  section: { fontSize: 16, fontWeight: '600', color: colors.text, marginTop: 6, marginBottom: 8 },
  muted: { fontSize: 14, color: colors.secondary },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 8 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  totalLabel: { fontSize: 16, fontWeight: '600', color: colors.text },
  totalValue: { fontSize: 19, fontWeight: '700', color: colors.text },
  addBtn: {
    marginTop: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 16,
    alignItems: 'center',
    backgroundColor: colors.card,
  },
  addText: { fontSize: 15, fontWeight: '600', color: colors.text },
  error: { color: colors.danger, fontSize: 14, marginBottom: 12 },
});
