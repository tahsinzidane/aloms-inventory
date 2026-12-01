import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Product } from '@/types';
import { colors, radius } from '@/theme';
import { formatTaka } from '@/utils/currency';
import { formatQuantity } from '@/utils/quantity';
import { isLowStock, isOutOfStock } from '@/utils/stock';
import { Card } from './Card';

export function ProductCard({
  product,
  onPress,
  onMenu,
}: {
  product: Product;
  onPress?: () => void;
  onMenu?: () => void;
}) {
  const low = isLowStock(product.stockGira);
  const out = isOutOfStock(product.stockGira);

  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <Card style={low ? styles.lowCard : undefined}>
        <View style={styles.row}>
          {product.imageUri ? (
            <Image source={{ uri: product.imageUri }} style={styles.thumb} accessibilityIgnoresInvertColors />
          ) : null}
          <View style={styles.main}>
            <Text style={styles.title}>{product.title}</Text>
            <Text style={styles.price}>
              {formatTaka(product.price)} / {product.unit}
            </Text>
            {product.stockGira != null ? (
              <Text style={[styles.sub, low && styles.stockLow]}>
                {out
                  ? 'Out of stock'
                  : low
                    ? `Low stock · ${formatQuantity(product.stockGira)} left`
                    : `Stock: ${formatQuantity(product.stockGira)}`}
              </Text>
            ) : null}
          </View>
          {onMenu ? (
            <Pressable
              onPress={onMenu}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={`Options for ${product.title}`}
              style={styles.menu}
            >
              <Text style={styles.menuText}>⋮</Text>
            </Pressable>
          ) : null}
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  lowCard: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.danger,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: radius.sm,
    marginRight: 12,
    backgroundColor: colors.muted,
  },
  main: { flex: 1 },
  title: { fontSize: 17, fontWeight: '600', color: colors.text, marginBottom: 6 },
  price: { fontSize: 15, fontWeight: '600', color: colors.text, marginBottom: 2 },
  sub: { fontSize: 13, color: colors.secondary, marginTop: 2 },
  stockLow: { color: colors.danger, fontWeight: '600' },
  menu: { paddingHorizontal: 10, paddingVertical: 4, minWidth: 44, alignItems: 'center' },
  menuText: { fontSize: 22, color: colors.secondary, fontWeight: '700' },
});
