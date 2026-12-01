import type { SQLiteDatabase } from 'expo-sqlite';
import type { Order, OrderItem, OrderStatus, OrderWithItems, ProductUnit } from '@/types';
import { DEFAULT_UNIT, GIRA_PER_GOZ, isSyncStatus } from '@/types';
import { newId, nowIso } from '@/utils/ids';
import { calcOrderTotal } from '@/utils/price';
import { formatQuantity } from '@/utils/quantity';

interface OrderRow {
  id: string;
  shopName: string;
  location: string;
  phone: string | null;
  memo: string | null;
  status: string;
  syncStatus: string;
  syncedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface OrderItemRow {
  id: string;
  orderId: string;
  productId: string | null;
  productTitle: string;
  /** Legacy decimal-Goz quantity, kept in sync for older databases. */
  quantity: number;
  /** Canonical ordered quantity in whole Gira. */
  quantityGira: number | null;
  unit: string;
  price: number;
  catalogUnit: string | null;
  catalogPrice: number | null;
  createdAt: string;
}

export interface OrderItemInput {
  productId: string | null;
  productTitle: string;
  quantityGira: number;
  unit: ProductUnit;
  price: number;
}

function toOrder(row: OrderRow): Order {
  return {
    id: row.id,
    shopName: row.shopName,
    location: row.location,
    phone: row.phone,
    memo: row.memo ?? null,
    status: row.status === 'previous' ? 'previous' : 'active',
    syncStatus: isSyncStatus(row.syncStatus) ? row.syncStatus : 'pending',
    syncedAt: row.syncedAt ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toQuantityGira(row: OrderItemRow): number {
  if (row.quantityGira != null) return row.quantityGira;
  return Math.max(1, Math.round(row.quantity * GIRA_PER_GOZ));
}

function toOrderItem(row: OrderItemRow): OrderItem {
  return {
    id: row.id,
    orderId: row.orderId,
    productId: row.productId,
    productTitle: row.productTitle,
    quantityGira: toQuantityGira(row),
    // The schema only stores 'goz' (legacy units are rewritten by migrateDb).
    unit: DEFAULT_UNIT,
    price: row.price,
    catalogUnit: row.catalogUnit ? DEFAULT_UNIT : null,
    catalogPrice: row.catalogPrice ?? null,
    createdAt: row.createdAt,
  };
}

export async function listOrders(
  db: SQLiteDatabase,
  status: OrderStatus,
  search?: string,
): Promise<OrderWithItems[]> {
  const q = (search ?? '').trim();
  const rows = q
    ? await db.getAllAsync<OrderRow>(
        `SELECT * FROM orders WHERE status = ? AND (shopName LIKE ? OR location LIKE ?) ORDER BY updatedAt DESC`,
        [status, `%${q}%`, `%${q}%`],
      )
    : await db.getAllAsync<OrderRow>(`SELECT * FROM orders WHERE status = ? ORDER BY updatedAt DESC`, [status]);
  const orders = rows.map(toOrder);
  if (orders.length === 0) return [];
  const ids = orders.map((o) => o.id);
  const placeholders = ids.map(() => '?').join(',');
  const itemRows = await db.getAllAsync<OrderItemRow>(
    `SELECT * FROM order_items WHERE orderId IN (${placeholders}) ORDER BY createdAt ASC`,
    ids,
  );
  const byOrder = new Map<string, OrderItem[]>();
  for (const r of itemRows) {
    const item = toOrderItem(r);
    const list = byOrder.get(item.orderId) ?? [];
    list.push(item);
    byOrder.set(item.orderId, list);
  }
  return orders.map((o) => {
    const items = byOrder.get(o.id) ?? [];
    return { ...o, items, total: calcOrderTotal(items), productCount: items.length };
  });
}

export async function getOrder(db: SQLiteDatabase, id: string): Promise<OrderWithItems | null> {
  const row = await db.getFirstAsync<OrderRow>(`SELECT * FROM orders WHERE id = ?`, [id]);
  if (!row) return null;
  const order = toOrder(row);
  const itemRows = await db.getAllAsync<OrderItemRow>(
    `SELECT * FROM order_items WHERE orderId = ? ORDER BY createdAt ASC`,
    [id],
  );
  const items = itemRows.map(toOrderItem);
  return { ...order, items, total: calcOrderTotal(items), productCount: items.length };
}

interface StockRow {
  title: string;
  stockGira: number | null;
}

/** Total requested quantity per product in Gira (multiple lines are merged). */
function qtyByProduct(items: { productId: string | null; quantityGira: number }[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const item of items) {
    if (!item.productId) continue;
    map.set(item.productId, (map.get(item.productId) ?? 0) + item.quantityGira);
  }
  return map;
}

/** Adds quantities back to tracked products (order edited or deleted). Untracked stock is skipped. */
async function restoreStock(
  db: SQLiteDatabase,
  items: { productId: string | null; quantityGira: number }[],
  now: string,
): Promise<void> {
  for (const [productId, qtyGira] of qtyByProduct(items)) {
    await db.runAsync(
      `UPDATE products
       SET stockGira = stockGira + ?, quantity = quantity + ?, updatedAt = ?
       WHERE id = ? AND stockGira IS NOT NULL`,
      [qtyGira, qtyGira / GIRA_PER_GOZ, now, productId],
    );
  }
}

/** Validates and subtracts ordered quantities from tracked products. Throws when stock is insufficient. */
async function deductStock(
  db: SQLiteDatabase,
  items: { productId: string | null; quantityGira: number }[],
  now: string,
): Promise<void> {
  for (const [productId, qtyGira] of qtyByProduct(items)) {
    const row = await db.getFirstAsync<StockRow>(
      `SELECT title, COALESCE(stockGira, CAST(ROUND(quantity * 16) AS INTEGER)) AS stockGira
       FROM products WHERE id = ?`,
      [productId],
    );
    if (!row || row.stockGira == null) continue;
    if (qtyGira > row.stockGira) {
      throw new Error(`Only ${formatQuantity(row.stockGira)} of ${row.title} left in stock.`);
    }
    await db.runAsync(
      `UPDATE products
       SET stockGira = stockGira - ?, quantity = quantity - ?, updatedAt = ?
       WHERE id = ? AND stockGira IS NOT NULL`,
      [qtyGira, qtyGira / GIRA_PER_GOZ, now, productId],
    );
  }
}

export async function createOrder(
  db: SQLiteDatabase,
  input: { shopName: string; location: string; phone: string | null; items: OrderItemInput[] },
): Promise<string> {
  const now = nowIso();
  const orderId = newId();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO orders (id, shopName, location, phone, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, 'active', ?, ?)`,
      [orderId, input.shopName.trim(), input.location.trim(), input.phone?.trim() || null, now, now],
    );
    for (const item of input.items) {
      await db.runAsync(
        `INSERT INTO order_items (id, orderId, productId, productTitle, quantity, quantityGira, unit, price, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          newId(),
          orderId,
          item.productId,
          item.productTitle,
          item.quantityGira / GIRA_PER_GOZ,
          item.quantityGira,
          item.unit,
          item.price,
          now,
        ],
      );
    }
    await deductStock(db, input.items, now);
  });
  return orderId;
}

export async function updateOrder(
  db: SQLiteDatabase,
  id: string,
  input: { shopName: string; location: string; phone: string | null; items: OrderItemInput[] },
): Promise<void> {
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    const oldItems = await db.getAllAsync<{ productId: string | null; quantityGira: number | null; quantity: number }>(
      `SELECT productId, quantityGira, quantity FROM order_items WHERE orderId = ?`,
      [id],
    );
    await db.runAsync(`UPDATE orders SET shopName = ?, location = ?, phone = ?, updatedAt = ? WHERE id = ?`, [
      input.shopName.trim(),
      input.location.trim(),
      input.phone?.trim() || null,
      now,
      id,
    ]);
    // Put the previous quantities back before validating the new ones, so editing
    // an order is not limited by its own already-deducted stock.
    await restoreStock(
      db,
      oldItems.map((i) => ({
        productId: i.productId,
        quantityGira: i.quantityGira ?? Math.max(1, Math.round(i.quantity * GIRA_PER_GOZ)),
      })),
      now,
    );
    await db.runAsync(`DELETE FROM order_items WHERE orderId = ?`, [id]);
    for (const item of input.items) {
      await db.runAsync(
        `INSERT INTO order_items (id, orderId, productId, productTitle, quantity, quantityGira, unit, price, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          newId(),
          id,
          item.productId,
          item.productTitle,
          item.quantityGira / GIRA_PER_GOZ,
          item.quantityGira,
          item.unit,
          item.price,
          now,
        ],
      );
    }
    await deductStock(db, input.items, now);
  });
}

export async function deleteOrder(db: SQLiteDatabase, id: string): Promise<void> {
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    const items = await db.getAllAsync<{ productId: string | null; quantityGira: number | null; quantity: number }>(
      `SELECT productId, quantityGira, quantity FROM order_items WHERE orderId = ?`,
      [id],
    );
    await restoreStock(
      db,
      items.map((i) => ({
        productId: i.productId,
        quantityGira: i.quantityGira ?? Math.max(1, Math.round(i.quantity * GIRA_PER_GOZ)),
      })),
      now,
    );
    await db.runAsync(`DELETE FROM order_items WHERE orderId = ?`, [id]);
    await db.runAsync(`DELETE FROM orders WHERE id = ?`, [id]);
  });
}

export async function archiveOrder(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync(`UPDATE orders SET status = 'previous', updatedAt = ? WHERE id = ?`, [nowIso(), id]);
}

export async function getActiveItems(db: SQLiteDatabase): Promise<OrderItem[]> {
  const rows = await db.getAllAsync<OrderItemRow>(
    `SELECT oi.* FROM order_items oi JOIN orders o ON o.id = oi.orderId WHERE o.status = 'active' ORDER BY oi.createdAt ASC`,
  );
  return rows.map(toOrderItem);
}

export async function getActiveTotal(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ total: number | null }>(
    `SELECT SUM(
       (COALESCE(oi.quantityGira, MAX(1, CAST(ROUND(oi.quantity * 16) AS INTEGER))) / 16.0) * oi.price
     ) AS total
     FROM order_items oi
     JOIN orders o ON o.id = oi.orderId
     WHERE o.status = 'active'`,
  );
  return row?.total ?? 0;
}
