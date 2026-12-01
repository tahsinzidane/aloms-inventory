/** Cloth is priced and sold by the goz, with gira as the sub-unit. */
export type ProductUnit = 'goz';

export const DEFAULT_UNIT: ProductUnit = 'goz';

/** The base unit is Goz; quantities are stored as whole Gira. 16 Gira = 1 Goz. */
export const GIRA_PER_GOZ = 16;

export interface UnitOption {
  value: ProductUnit;
  label: string;
}

/** Extensible: add entries here (and the DB CHECK in db/database.ts) for new units. */
export const UNITS: UnitOption[] = [{ value: 'goz', label: 'Goz' }];

export function isProductUnit(value: string): value is ProductUnit {
  return value === 'goz';
}

export interface Product {
  id: string;
  title: string;
  price: number;
  unit: ProductUnit;
  /** Stock in whole Gira. Null means stock is not tracked. */
  stockGira: number | null;
  category: string | null;
  /** Local gallery image URI. No upload — the file lives on the device. */
  imageUri: string | null;
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus = 'active' | 'previous';

export type SyncStatus = 'pending' | 'synced' | 'failed';

export function isSyncStatus(value: string): value is SyncStatus {
  return value === 'pending' || value === 'synced' || value === 'failed';
}

export interface Order {
  id: string;
  shopName: string;
  location: string;
  phone: string | null;
  memo: string | null;
  status: OrderStatus;
  syncStatus: SyncStatus;
  syncedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  /** Nullable: catalog product may be deleted; snapshot fields keep history. */
  productId: string | null;
  productTitle: string;
  /** Ordered amount in whole Gira (16 Gira = 1 Goz). */
  quantityGira: number;
  unit: ProductUnit;
  /** Snapshot of effective unit price at order time. Never mutated by catalog edits. */
  price: number;
  /** Original catalog unit/price for display history. NULL when unknown. */
  catalogUnit: ProductUnit | null;
  catalogPrice: number | null;
  createdAt: string;
}

export interface OrderWithItems extends Order {
  items: OrderItem[];
  total: number;
  productCount: number;
}

export interface ProductSummaryRow {
  key: string;
  productTitle: string;
  unit: ProductUnit;
  unitPrice: number;
  /** Total quantity in whole Gira. */
  totalGira: number;
  total: number;
}
