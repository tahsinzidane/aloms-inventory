import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { colors, spacing } from '@/theme';
import { createProduct } from '@/db/products';
import type { ProductUnit } from '@/types';
import { DEFAULT_UNIT } from '@/types';
import { validateProduct } from '@/utils/validation';
import { TextField } from '@/components/TextField';
import { UnitPicker } from '@/components/UnitPicker';
import { Button } from '@/components/Button';
import { ProductImagePicker } from '@/components/ProductImagePicker';
import { DualQuantityFields } from '@/components/DualQuantityFields';

export default function NewProductScreen() {
  const db = useSQLiteContext();
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState<ProductUnit>(DEFAULT_UNIT);
  const [stockGira, setStockGira] = useState<number | null>(null);
  const [stockError, setStockError] = useState<string | null>(null);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
      await createProduct(db, {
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

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ProductImagePicker value={imageUri} onChange={setImageUri} />
        <TextField label="Product Title" value={title} onChangeText={setTitle} placeholder="N124" autoCapitalize="characters" />
        <TextField
          label="Price"
          value={price}
          onChangeText={setPrice}
          placeholder="480"
          keyboardType="numeric"
        />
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
        <Button title={saving ? 'Saving...' : 'Add Product'} onPress={save} disabled={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: 40 },
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 6 },
  error: { color: colors.danger, fontSize: 14, marginBottom: 12 },
});
