import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { OrderWithItems } from '@/types';
import { colors } from '@/theme';
import { formatTaka } from '@/utils/currency';
import { formatDate } from '@/utils/dates';
import { Card } from './Card';

export function OrderCard({ order, onPress, showDate }: { order: OrderWithItems; onPress: () => void; showDate?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <Card>
        <Text style={styles.shop}>{order.shopName.trim() || 'Unnamed customer'}</Text>
        {order.location.trim() ? <Text style={styles.loc}>{order.location}</Text> : null}
        <View style={styles.footer}>
          <Text style={styles.meta}>
            {order.productCount} {order.productCount === 1 ? 'product' : 'products'}
          </Text>
          <Text style={styles.total}>{formatTaka(order.total)}</Text>
        </View>
        {showDate ? <Text style={styles.date}>{formatDate(order.updatedAt)}</Text> : null}
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shop: { fontSize: 17, fontWeight: '600', color: colors.text },
  loc: { fontSize: 13, color: colors.secondary, marginTop: 2 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  meta: { fontSize: 13, color: colors.secondary },
  total: { fontSize: 17, fontWeight: '700', color: colors.text },
  date: { fontSize: 12, color: colors.secondary, marginTop: 8 },
});
