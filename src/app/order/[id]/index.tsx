import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { colors, spacing } from '@/theme';
import { archiveOrder, deleteOrder, getOrder } from '@/db/orders';
import type { OrderWithItems } from '@/types';
import { formatTaka } from '@/utils/currency';
import { formatQuantity } from '@/utils/quantity';
import { formatDate } from '@/utils/dates';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { OrderItemRow } from '@/components/OrderItemRow';
import { confirmDestructive } from '@/components/ConfirmDialog';

export default function OrderDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const orderId = String(id);
  const db = useSQLiteContext();
  const [order, setOrder] = useState<OrderWithItems | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setOrder(await getOrder(db, orderId));
    } finally {
      setLoading(false);
    }
  }, [db, orderId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (loading) return <ActivityIndicator style={styles.loader} />;
  if (!order) {
    return (
      <View style={styles.container}>
        <Text style={styles.muted}>Order not found.</Text>
      </View>
    );
  }

  const isActive = order.status === 'active';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card>
        <Text style={styles.shop}>{order.shopName.trim() || 'Unnamed customer'}</Text>
        {order.location.trim() ? <Text style={styles.loc}>{order.location}</Text> : null}
        {order.phone ? <Text style={styles.loc}>{order.phone}</Text> : null}
        <Text style={styles.date}>{formatDate(order.createdAt)}</Text>
        {!isActive ? <Text style={styles.archived}>Archived</Text> : null}
      </Card>

      <Text style={styles.section}>Products</Text>
      <Card>
        {order.items.map((item) => (
          <OrderItemRow key={item.id} item={item} />
        ))}
        <View style={styles.divider} />
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>{formatTaka(order.total)}</Text>
        </View>
        <Text style={styles.count}>
          {order.productCount} {order.productCount === 1 ? 'product' : 'products'} ·{' '}
          {order.items.map((i) => formatQuantity(i.quantityGira)).join(', ') || '—'}
        </Text>
      </Card>

      <View style={styles.actions}>
        <Button title="Edit" variant="secondary" onPress={() => router.push(`/order/${order.id}/edit` as never)} />
        {isActive ? (
          <Button
            title="Archive Order"
            onPress={async () => {
              await archiveOrder(db, order.id);
              router.back();
            }}
          />
        ) : null}
        <Button
          title="Delete"
          variant="danger"
          onPress={() =>
            confirmDestructive({
              title: 'Delete this order?',
              message: 'This action cannot be undone.',
              confirmLabel: 'Delete',
              onConfirm: async () => {
                await deleteOrder(db, order.id);
                router.back();
              },
            })
          }
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loader: { flex: 1, marginTop: 60 },
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: 40 },
  shop: { fontSize: 19, fontWeight: '700', color: colors.text },
  loc: { fontSize: 14, color: colors.secondary, marginTop: 2 },
  date: { fontSize: 12, color: colors.secondary, marginTop: 8 },
  archived: {
    marginTop: 10,
    alignSelf: 'flex-start',
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  section: { fontSize: 16, fontWeight: '600', color: colors.text, marginTop: 18, marginBottom: 8 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 8 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  totalLabel: { fontSize: 16, fontWeight: '600', color: colors.text },
  totalValue: { fontSize: 19, fontWeight: '700', color: colors.text },
  count: { fontSize: 12, color: colors.secondary, marginTop: 6 },
  actions: { marginTop: 18, gap: 10 },
  muted: { fontSize: 14, color: colors.secondary, textAlign: 'center', marginTop: 40 },
});
