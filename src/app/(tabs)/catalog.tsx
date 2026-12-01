import { useCallback, useState } from 'react';
import { ActionSheetIOS, Alert, FlatList, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { colors, spacing } from '@/theme';
import { deleteProduct, listProducts } from '@/db/products';
import type { Product } from '@/types';
import { ProductCard } from '@/components/ProductCard';
import { SearchBar } from '@/components/SearchBar';
import { EmptyState } from '@/components/EmptyState';
import { Card } from '@/components/Card';
import { confirmDestructive } from '@/components/ConfirmDialog';

export default function CatalogScreen() {
  const db = useSQLiteContext();
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setProducts(await listProducts(db, search));
    } finally {
      setLoading(false);
    }
  }, [db, search]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function openMenu(product: Product) {
    const doEdit = () => router.push(`/product/${product.id}` as never);
    const doDelete = () =>
      confirmDestructive({
        title: 'Delete this product?',
        message: 'Historical orders keep their saved product info.',
        confirmLabel: 'Delete',
        onConfirm: async () => {
          await deleteProduct(db, product.id);
          load();
        },
      });
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: ['Cancel', 'Edit', 'Delete'], destructiveButtonIndex: 2, cancelButtonIndex: 0 },
        (idx) => {
          if (idx === 1) doEdit();
          if (idx === 2) doDelete();
        },
      );
    } else {
      Alert.alert(product.title, undefined, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Edit', onPress: doEdit },
        { text: 'Delete', style: 'destructive', onPress: doDelete },
      ]);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Catalog</Text>
        <Pressable onPress={() => router.push('/product/new')} hitSlop={10} accessibilityRole="button">
          <Text style={styles.add}>+ Add</Text>
        </Pressable>
      </View>
      <SearchBar value={search} onChange={setSearch} placeholder="Search products..." />
      <FlatList
        data={products}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          !loading ? (
            <Card>
              <EmptyState
                title="No products yet"
                message="Add your first product to start building your catalog."
                actionLabel="+ Add Product"
                onAction={() => router.push('/product/new')}
              />
            </Card>
          ) : undefined
        }
        renderItem={({ item }) => (
          <ProductCard product={item} onMenu={() => openMenu(item)} onPress={() => router.push(`/product/${item.id}` as never)} />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.md, paddingTop: 56 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  add: { fontSize: 16, fontWeight: '600', color: colors.text },
  list: { paddingBottom: 40 },
});
