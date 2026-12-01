import { GIRA_PER_GOZ } from '@/types';

/** Stock at or below five Goz is considered low. Stored in whole Gira. */
export const LOW_STOCK_THRESHOLD_GIRA = 5 * GIRA_PER_GOZ;

/** `null` quantity means stock is not tracked, so it is never low. */
export function isLowStock(stockGira: number | null | undefined): boolean {
  return stockGira != null && stockGira <= LOW_STOCK_THRESHOLD_GIRA;
}

export function isOutOfStock(stockGira: number | null | undefined): boolean {
  return stockGira != null && stockGira <= 0;
}
