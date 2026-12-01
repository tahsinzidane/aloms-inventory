import type { ProductUnit } from '@/types';
import { isProductUnit } from '@/types';

export function validateProduct(input: {
  title: string;
  priceText: string;
  unit: string;
  stockGira: number | null;
}): { title: string; price: number; unit: ProductUnit; stockGira: number | null; error: string | null } {
  const title = input.title.trim();
  if (!title)
    return { title, price: 0, unit: 'goz', stockGira: null, error: 'Product title is required.' };

  const price = Number(input.priceText.trim());
  if (input.priceText.trim() === '' || !Number.isFinite(price))
    return { title, price: 0, unit: 'goz', stockGira: null, error: 'Price is required.' };
  if (price < 0)
    return { title, price: 0, unit: 'goz', stockGira: null, error: 'Price must be 0 or more.' };

  if (!isProductUnit(input.unit))
    return { title, price, unit: 'goz', stockGira: null, error: 'Unit is required.' };

  if (input.stockGira != null && (!Number.isInteger(input.stockGira) || input.stockGira < 0))
    return { title, price, unit: input.unit, stockGira: null, error: 'Stock must be a whole number of Gira.' };

  return { title, price, unit: input.unit, stockGira: input.stockGira, error: null };
}

