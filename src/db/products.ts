import type { SQLiteDatabase } from 'expo-sqlite';
import type { Product, ProductUnit } from '@/types';
import { DEFAULT_UNIT, GIRA_PER_GOZ } from '@/types';
import { newId, nowIso } from '@/utils/ids';

interface ProductRow {
  id: string;
  title: string;
  price: number;
  unit: string;
  /** Legacy decimal-Goz stock, kept in sync for older databases. */
  quantity: number | null;
  /** Canonical stock in whole Gira. */
  stockGira: number | null;
  category: string | null;
  imageUri: string | null;
  createdAt: string;
  updatedAt: string;
}

function toStockGira(row: ProductRow): number | null {
  if (row.stockGira != null) return row.stockGira;
  return row.quantity != null ? Math.round(row.quantity * GIRA_PER_GOZ) : null;
}

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    title: row.title,
    price: row.price,
    // The schema only stores 'goz' (legacy units are rewritten by migrateDb).
    unit: DEFAULT_UNIT,
    stockGira: toStockGira(row),
    category: row.category ?? null,
    imageUri: row.imageUri ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function listProducts(db: SQLiteDatabase, search?: string): Promise<Product[]> {
  const q = (search ?? '').trim();
  if (q) {
    const rows = await db.getAllAsync<ProductRow>(
      `SELECT * FROM products WHERE title LIKE ? ORDER BY title COLLATE NOCASE ASC`,
      [`%${q}%`],
    );
    return rows.map(toProduct);
  }
  const rows = await db.getAllAsync<ProductRow>(`SELECT * FROM products ORDER BY title COLLATE NOCASE ASC`);
  return rows.map(toProduct);
}

export async function getProduct(db: SQLiteDatabase, id: string): Promise<Product | null> {
  const row = await db.getFirstAsync<ProductRow>(`SELECT * FROM products WHERE id = ?`, [id]);
  return row ? toProduct(row) : null;
}

/** Decimal Goz mirror for the legacy NOT NULL-free column. */
function legacyGoz(stockGira: number | null): number | null {
  return stockGira == null ? null : stockGira / GIRA_PER_GOZ;
}

export async function createProduct(
  db: SQLiteDatabase,
  input: { title: string; price: number; unit: ProductUnit; stockGira: number | null; imageUri?: string | null },
): Promise<Product> {
  const now = nowIso();
  const product: Product = {
    id: newId(),
    title: input.title,
    price: input.price,
    unit: input.unit,
    stockGira: input.stockGira,
    category: null,
    imageUri: input.imageUri ?? null,
    createdAt: now,
    updatedAt: now,
  };
  await db.runAsync(
    `INSERT INTO products (id, title, price, unit, quantity, stockGira, category, imageUri, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      product.id,
      product.title,
      product.price,
      product.unit,
      legacyGoz(product.stockGira),
      product.stockGira,
      product.category,
      product.imageUri,
      product.createdAt,
      product.updatedAt,
    ],
  );
  return product;
}

export async function updateProduct(
  db: SQLiteDatabase,
  id: string,
  input: { title: string; price: number; unit: ProductUnit; stockGira: number | null; imageUri?: string | null },
): Promise<void> {
  await db.runAsync(
    `UPDATE products
     SET title = ?, price = ?, unit = ?, quantity = ?, stockGira = ?, imageUri = ?, updatedAt = ?
     WHERE id = ?`,
    [
      input.title,
      input.price,
      input.unit,
      legacyGoz(input.stockGira),
      input.stockGira,
      input.imageUri ?? null,
      nowIso(),
      id,
    ],
  );
}

/** Deleting a product NEVER touches order_items (snapshot preserved, productId SET NULL). */
export async function deleteProduct(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync(`DELETE FROM products WHERE id = ?`, [id]);
}
