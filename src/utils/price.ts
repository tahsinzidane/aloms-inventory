import type { OrderItem, ProductSummaryRow } from '@/types';
import { GIRA_PER_GOZ } from '@/types';

/** Price is per Goz; quantities are canonical whole Gira. */
export function calcItemTotal(quantityGira: number, unitPrice: number): number {
  return (quantityGira / GIRA_PER_GOZ) * unitPrice;
}

export function calcOrderTotal(items: Pick<OrderItem, 'quantityGira' | 'price'>[]): number {
  return items.reduce((sum, i) => sum + calcItemTotal(i.quantityGira, i.price), 0);
}

/**
 * Aggregate active-order items for Home summary.
 * Groups by title + unit + unit price so catalog price changes
 * create separate rows instead of corrupting history.
 */
export function aggregateItems(items: OrderItem[]): ProductSummaryRow[] {
  const map = new Map<string, ProductSummaryRow>();
  for (const item of items) {
    const key = `${item.productTitle}__${item.unit}__${item.price}`;
    const existing = map.get(key);
    if (existing) {
      existing.totalGira += item.quantityGira;
      existing.total += calcItemTotal(item.quantityGira, item.price);
    } else {
      map.set(key, {
        key,
        productTitle: item.productTitle,
        unit: item.unit,
        unitPrice: item.price,
        totalGira: item.quantityGira,
        total: calcItemTotal(item.quantityGira, item.price),
      });
    }
  }
  return [...map.values()].sort((a, b) => a.productTitle.localeCompare(b.productTitle));
}
