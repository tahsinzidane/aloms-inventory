import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { colors } from '@/theme';
import { listProducts } from '@/db/products';
import { getOrder, updateOrder } from '@/db/orders';
import type { Product } from '@/types';
import { OrderForm } from '@/components/OrderForm';

export default function EditOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const orderId = String(id);
  const db = useSQLiteContext();
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [initial, setInitial] = useState<{
    shopName: string;
    location: string;
    phone: string;
    items: { productId: string | null; productTitle: string; quantityGira: number; unit: Product['unit']; price: number }[];
  } | null>(null);

  useEffect(() => {
    (async () => {
      const [products, order] = await Promise.all([listProducts(db), getOrder(db, orderId)]);
      setCatalog(products);
      if (!order) {
        router.back();
        return;
      }
      setInitial({
        shopName: order.shopName,
        location: order.location,
        phone: order.phone ?? '',
        items: order.items.map((i) => ({
          productId: i.productId,
          productTitle: i.productTitle,
          quantityGira: i.quantityGira,
          unit: i.unit,
          price: i.price,
        })),
      });
    })();
  }, [db, orderId]);

  if (!initial) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
        <Text style={styles.muted}>Loading order...</Text>
      </View>
    );
  }

  return (
    <OrderForm
      initialShop={initial.shopName}
      initialLocation={initial.location}
      initialPhone={initial.phone}
      initialItems={initial.items}
      catalog={catalog}
      submitLabel="Save Changes"
      onSubmit={async (data) => {
        await updateOrder(db, orderId, data);
        router.back();
      }}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  muted: { marginTop: 12, color: colors.secondary, fontSize: 14 },
});
