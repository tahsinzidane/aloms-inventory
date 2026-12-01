import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { colors, radius, spacing } from '@/theme';
import { getActiveItems, getActiveTotal, listOrders } from '@/db/orders';
import type { OrderWithItems, ProductSummaryRow } from '@/types';
import { aggregateItems } from '@/utils/price';
import { formatTaka } from '@/utils/currency';
import { formatQuantity } from '@/utils/quantity';
import { greeting } from '@/utils/dates';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { OrderCard } from '@/components/OrderCard';
import { EmptyState } from '@/components/EmptyState';

export default function HomeScreen() {
  const db = useSQLiteContext();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<ProductSummaryRow[]>([]);
  const [orders, setOrders] = useState<OrderWithItems[]>([]);

  const load = useCallback(async () => {
    try {
      const [t, items, active] = await Promise.all([
        getActiveTotal(db),
        getActiveItems(db),
        listOrders(db, 'active'),
      ]);
      setTotal(t);
      setSummary(aggregateItems(items));
      setOrders(active);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
    >
      <Text style={styles.greet}>{greeting()}</Text>

      <Card style={styles.hero}>
        <Text style={styles.heroLabel}>Active Order Value</Text>
        <Text style={styles.heroValue}>{loading ? '…' : formatTaka(total)}</Text>
      </Card>

      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Order Summary</Text>
      </View>
      <Card>
        {summary.length === 0 ? (
          <Text style={styles.muted}>No active order items.</Text>
        ) : (
          <>
            {summary.map((row) => (
              <View key={row.key} style={styles.sumRow}>
                <View style={styles.sumMain}>
                  <Text style={styles.sumTitle}>{row.productTitle}</Text>
                  <Text style={styles.sumSub}>
                    {formatQuantity(row.totalGira)}
                  </Text>
                </View>
                <Text style={styles.sumTotal}>{formatTaka(row.total)}</Text>
              </View>
            ))}
            <View style={styles.sumDivider} />
            <View style={styles.sumRow}>
              <Text style={styles.sumTotalLabel}>Total</Text>
              <Text style={styles.sumTotal}>{formatTaka(total)}</Text>
            </View>
          </>
        )}
      </Card>

      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Active Orders</Text>
      </View>
      {orders.length === 0 ? (
        <Card>
          <EmptyState
            title="No active orders"
            message="Create an order when you receive one."
            actionLabel="+ Place Order"
            onAction={() => router.push('/order/new')}
          />
        </Card>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => o.id}
          scrollEnabled={false}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          renderItem={({ item }) => (
            <OrderCard order={item} onPress={() => router.push(`/order/${item.id}` as never)} />
          )}
        />
      )}

      <View style={styles.cta}>
        <Button title="+ Place Order" onPress={() => router.push('/order/new')} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: 40 },
  greet: { fontSize: 20, fontWeight: '700', color: colors.text, marginBottom: 12, marginTop: 8 },
  hero: { borderRadius: radius.lg, padding: 20, marginBottom: 20 },
  heroLabel: { fontSize: 14, color: colors.secondary, marginBottom: 6 },
  heroValue: { fontSize: 32, fontWeight: '700', color: colors.text },
  sectionRow: { marginBottom: 10, marginTop: 4 },
  sectionTitle: { fontSize: 17, fontWeight: '600', color: colors.text },
  muted: { fontSize: 14, color: colors.secondary },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
  sumMain: { flex: 1 },
  sumTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  sumSub: { fontSize: 13, color: colors.secondary, marginTop: 2 },
  sumTotal: { fontSize: 15, fontWeight: '700', color: colors.text, marginLeft: 12 },
  sumDivider: { height: 1, backgroundColor: colors.border, marginVertical: 4 },
  sumTotalLabel: { fontSize: 15, fontWeight: '600', color: colors.text },
  cta: { marginTop: 20 },
});
