import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { colors, spacing } from '@/theme';
import { getProduct, updateProduct } from '@/db/products';
import type { ProductUnit } from '@/types';
import { DEFAULT_UNIT } from '@/types';
import { validateProduct } from '@/utils/validation';
import { TextField } from '@/components/TextField';
import { UnitPicker } from '@/components/UnitPicker';
import { Button } from '@/components/Button';
import { ProductImagePicker } from '@/components/ProductImagePicker';
import { DualQuantityFields } from '@/components/DualQuantityFields';

export default function EditProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const [ready, setReady] = useState(false);
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState<ProductUnit>(DEFAULT_UNIT);
  const [stockGira, setStockGira] = useState<number | null>(null);
  const [stockError, setStockError] = useState<string | null>(null);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const p = await getProduct(db, String(id));
      if (!p) {
        router.back();
        return;
      }
      setTitle(p.title);
      setPrice(String(p.price));
      setUnit(p.unit);
      setStockGira(p.stockGira);
      setImageUri(p.imageUri);
      setReady(true);
    })();
  }, [db, id]);

  async function save() {
    if (stockError) {
      setError(stockError);
      return;
    }
    const v = validateProduct({ title, priceText: price, unit, stockGira });
    if (v.error) {
      setError(v.error);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await updateProduct(db, String(id), {
        title: v.title,
        price: v.price,
        unit: v.unit,
        stockGira: v.stockGira,
        imageUri,
      });
      router.back();
    } finally {
      setSaving(false);
    }
  }

  if (!ready) return <ActivityIndicator style={styles.loader} />;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ProductImagePicker value={imageUri} onChange={setImageUri} />
        <TextField label="Product Title" value={title} onChangeText={setTitle} placeholder="N124" />
        <TextField label="Price" value={price} onChangeText={setPrice} placeholder="480" keyboardType="numeric" />
        <UnitPicker value={unit} onChange={setUnit} />
        <Text style={styles.label}>Stock (optional)</Text>
        <DualQuantityFields
          value={stockGira}
          onChange={setStockGira}
          onErrorChange={setStockError}
          allowEmpty
          accessibilityPrefix="Stock"
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button title={saving ? 'Saving...' : 'Save Changes'} onPress={save} disabled={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loader: { flex: 1, marginTop: 60 },
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: 40 },
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 6 },
  error: { color: colors.danger, fontSize: 14, marginBottom: 12 },
});
