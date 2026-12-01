import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { listProducts } from '@/db/products';
import { createOrder } from '@/db/orders';
import type { Product } from '@/types';
import { OrderForm } from '@/components/OrderForm';

export default function NewOrderScreen() {
  const db = useSQLiteContext();
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      setCatalog(await listProducts(db));
      setReady(true);
    })();
  }, [db]);

  if (!ready) return <ActivityIndicator style={styles.loader} />;

  return (
    <OrderForm
      catalog={catalog}
      submitLabel="Save Order"
      onSubmit={async (data) => {
        const id = await createOrder(db, data);
        router.replace(`/order/${id}` as never);
      }}
    />
  );
}

const styles = StyleSheet.create({
  loader: { flex: 1, marginTop: 60 },
});
