import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { colors, spacing } from '@/theme';
import { listOrders } from '@/db/orders';
import type { OrderStatus, OrderWithItems } from '@/types';
import { OrderCard } from '@/components/OrderCard';
import { SearchBar } from '@/components/SearchBar';
import { EmptyState } from '@/components/EmptyState';
import { Card } from '@/components/Card';

export default function OrdersScreen() {
  const db = useSQLiteContext();
  const [tab, setTab] = useState<OrderStatus>('active');
  const [search, setSearch] = useState('');
  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setOrders(await listOrders(db, tab, search));
    } finally {
      setLoading(false);
    }
  }, [db, tab, search]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Orders</Text>
      <View style={styles.tabs}>
        {(['active', 'previous'] as OrderStatus[]).map((t) => (
          <Pressable
            key={t}
            onPress={() => {
              setTab(t);
              setLoading(true);
            }}
            style={[styles.tab, tab === t && styles.tabActive]}
            accessibilityRole="button"
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'active' ? 'Active Orders' : 'Previous Orders'}
            </Text>
          </Pressable>
        ))}
      </View>
      <SearchBar value={search} onChange={setSearch} placeholder="Search customers..." />
      {loading ? (
        <ActivityIndicator style={styles.loader} />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => o.id}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <Card>
              <EmptyState
                title={tab === 'active' ? 'No active orders' : 'No previous orders'}
                message={
                  tab === 'active'
                    ? 'Create an order when you receive one.'
                    : 'Archived orders will appear here.'
                }
                actionLabel={tab === 'active' ? '+ Place Order' : undefined}
                onAction={tab === 'active' ? () => router.push('/order/new') : undefined}
              />
            </Card>
          }
          renderItem={({ item }) => (
            <OrderCard
              order={item}
              showDate={tab === 'previous'}
              onPress={() => router.push(`/order/${item.id}` as never)}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.md, paddingTop: 56 },
  title: { fontSize: 22, fontWeight: '700', color: colors.text, marginBottom: 12 },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tab: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
  },
  tabActive: { backgroundColor: colors.text, borderColor: colors.text },
  tabText: { fontSize: 14, fontWeight: '600', color: colors.secondary },
  tabTextActive: { color: '#fff' },
  list: { paddingBottom: 40 },
  loader: { marginTop: 40 },
});
