import type { SQLiteDatabase } from 'expo-sqlite';

export const DATABASE_NAME = 'order-manager.db';
const DATABASE_VERSION = 5;

/**
 * Full desired schema. Fresh databases are created with every column in place;
 * older databases are reconciled column-by-column against `EXPECTED_COLUMNS`.
 *
 * We deliberately do NOT gate the column checks on `PRAGMA user_version`.
 * A migration that was interrupted after its DDL but before its version bump
 * (or a version that was bumped out of order) leaves `user_version` ahead of
 * the real schema, and gating on it then fails forever with errors such as
 * "duplicate column name" or "no column named ...".
 *
 * `name` is interpolated so the same definition is reused when rebuilding the
 * table (SQLite cannot alter a CHECK constraint, so `unit` had to be rebuilt
 * once to move from piece/dozen/box to goz). See `rebuildForGozUnit`.
 */
function productsTableSql(name: string): string {
  return `
CREATE TABLE IF NOT EXISTS ${name} (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  price REAL NOT NULL CHECK (price >= 0),
  unit TEXT NOT NULL CHECK (unit IN ('goz')),
  quantity REAL NULL CHECK (quantity IS NULL OR quantity >= 0),
  stockGira INTEGER NULL CHECK (stockGira IS NULL OR stockGira >= 0),
  category TEXT NULL,
  imageUri TEXT NULL,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);`;
}

function ordersTableSql(name: string): string {
  return `
CREATE TABLE IF NOT EXISTS ${name} (
  id TEXT PRIMARY KEY NOT NULL,
  shopName TEXT NOT NULL,
  location TEXT NOT NULL,
  phone TEXT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'previous')),
  memo TEXT NULL,
  syncStatus TEXT NOT NULL DEFAULT 'pending' CHECK (syncStatus IN ('pending', 'synced', 'failed')),
  syncedAt TEXT NULL,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);`;
}

function orderItemsTableSql(name: string): string {
  return `
CREATE TABLE IF NOT EXISTS ${name} (
  id TEXT PRIMARY KEY NOT NULL,
  orderId TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  productId TEXT NULL REFERENCES products(id) ON DELETE SET NULL,
  productTitle TEXT NOT NULL,
  quantity REAL NOT NULL CHECK (quantity > 0),
  quantityGira INTEGER NOT NULL CHECK (quantityGira > 0),
  unit TEXT NOT NULL CHECK (unit IN ('goz')),
  price REAL NOT NULL CHECK (price >= 0),
  catalogUnit TEXT NULL,
  catalogPrice REAL NULL,
  createdAt TEXT NOT NULL
);`;
}

const CREATE_TABLES_SQL = [
  productsTableSql('products'),
  ordersTableSql('orders'),
  orderItemsTableSql('order_items'),
].join('\n');

const CREATE_INDEXES_SQL = `
CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(orderId);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_products_title ON products(title);
CREATE INDEX IF NOT EXISTS idx_orders_sync ON orders(syncStatus);
`;

type ColumnSpec = { name: string; definition: string };

/** Columns added after v1, plus the v1 columns for older databases. */
const EXPECTED_COLUMNS: Record<string, ColumnSpec[]> = {
  products: [
    { name: 'quantity', definition: 'REAL NULL' },
    { name: 'stockGira', definition: 'INTEGER NULL' },
    { name: 'category', definition: 'TEXT NULL' },
    { name: 'imageUri', definition: 'TEXT NULL' },
  ],
  orders: [
    { name: 'phone', definition: 'TEXT NULL' },
    { name: 'status', definition: `TEXT NOT NULL DEFAULT 'active'` },
    { name: 'memo', definition: 'TEXT NULL' },
    {
      name: 'syncStatus',
      definition: `TEXT NOT NULL DEFAULT 'pending' CHECK (syncStatus IN ('pending', 'synced', 'failed'))`,
    },
    { name: 'syncedAt', definition: 'TEXT NULL' },
  ],
  order_items: [
    { name: 'productId', definition: 'TEXT NULL' },
    { name: 'quantityGira', definition: 'INTEGER NULL' },
    { name: 'catalogUnit', definition: 'TEXT NULL' },
    { name: 'catalogPrice', definition: 'REAL NULL' },
  ],
};

/**
 * Canonical quantities are whole Gira. Legacy REAL Goz values are converted
 * once (rounded to the nearest 1/16 Goz) so existing stock and order history
 * keep working with the new integer representation.
 */
const BACKFILL_GIRA_SQL = `
UPDATE products
SET stockGira = CAST(ROUND(quantity * 16) AS INTEGER)
WHERE quantity IS NOT NULL AND stockGira IS NULL;

UPDATE order_items
SET quantityGira = MAX(1, CAST(ROUND(quantity * 16) AS INTEGER))
WHERE quantityGira IS NULL;
`;

async function existingColumns(db: SQLiteDatabase, table: string): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
  return new Set(rows.map((row) => row.name));
}

/** True when the table exists and its DDL already allows the goz unit. */
async function tableAcceptsGoz(db: SQLiteDatabase, table: string): Promise<boolean | null> {
  const row = await db.getFirstAsync<{ sql: string }>(
    `SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?`,
    [table],
  );
  if (!row) return null; // table does not exist yet
  return row.sql.includes(`'goz'`);
}

/**
 * SQLite cannot alter a CHECK constraint, so the legacy
 * `CHECK (unit IN ('piece','dozen','box'))` is replaced by rebuilding both
 * unit-bearing tables (the documented 12-step ALTER procedure): create the new
 * tables, copy every row with its unit rewritten to 'goz', drop the old tables,
 * rename, then recreate indexes. Foreign keys must be OFF for this and are
 * restored by the caller. The caller runs this inside the migration
 * transaction, so an interrupted rebuild rolls back and is retried.
 */
async function rebuildForGozUnit(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`DROP TABLE IF EXISTS products_new; DROP TABLE IF EXISTS order_items_new;`);

  await db.execAsync(productsTableSql('products_new'));
  await db.execAsync(`
  INSERT INTO products_new (id, title, price, unit, quantity, stockGira, category, imageUri, createdAt, updatedAt)
  SELECT id, title, price, 'goz', quantity,
         COALESCE(stockGira, CAST(ROUND(quantity * 16) AS INTEGER)),
         category, imageUri, createdAt, updatedAt
  FROM products;
`);

  await db.execAsync(orderItemsTableSql('order_items_new'));
  await db.execAsync(`
  INSERT INTO order_items_new (id, orderId, productId, productTitle, quantity, quantityGira, unit, price, catalogUnit, catalogPrice, createdAt)
  SELECT id, orderId, productId, productTitle, quantity,
         COALESCE(quantityGira, MAX(1, CAST(ROUND(quantity * 16) AS INTEGER))),
         'goz', price,
         CASE WHEN catalogUnit IS NULL THEN NULL ELSE 'goz' END,
         catalogPrice, createdAt
  FROM order_items;
`);

  // Child first, then parent. FKs are off, so no cascade runs and no orphan
  // check fires while the old parent is briefly absent.
  await db.execAsync(`
  DROP TABLE order_items;
  DROP TABLE products;
  ALTER TABLE products_new RENAME TO products;
  ALTER TABLE order_items_new RENAME TO order_items;
`);
}

/**
 * Brings the database schema in line with EXPECTED_COLUMNS and the goz unit.
 * Every step is idempotent, so this is safe to run on every startup, on a fresh
 * install, on a half-migrated database, or on one whose `user_version` is wrong.
 */
export async function migrateDb(db: SQLiteDatabase): Promise<void> {
  // Connection settings must be applied outside a transaction.
  await db.execAsync(`PRAGMA journal_mode = WAL;`);

  // Decide before the transaction: a missing table is created correctly by
  // CREATE TABLE IF NOT EXISTS, so only an existing legacy table needs a rebuild.
  const productsOk = await tableAcceptsGoz(db, 'products');
  const itemsOk = await tableAcceptsGoz(db, 'order_items');
  const needsUnitRebuild = productsOk === false || itemsOk === false;

  if (needsUnitRebuild) await db.execAsync(`PRAGMA foreign_keys = OFF;`);

  try {
    await db.withTransactionAsync(async () => {
      await db.execAsync(CREATE_TABLES_SQL);

      for (const [table, columns] of Object.entries(EXPECTED_COLUMNS)) {
        const present = await existingColumns(db, table);
        for (const column of columns) {
          if (present.has(column.name)) continue;
          await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${column.name} ${column.definition};`);
        }
      }

      // Convert legacy decimal-Goz rows before the rebuild so the new tables
      // receive the integer column, then reconcile any leftovers afterwards.
      await db.execAsync(BACKFILL_GIRA_SQL);

      // Reconcile first, so the rebuild can copy every column on old databases.
      if (needsUnitRebuild) await rebuildForGozUnit(db);

      await db.execAsync(CREATE_INDEXES_SQL);

      // Backfill remaining rows (including those just copied by a rebuild) and
      // snapshot columns for rows created before they existed so order history
      // stays reconstructible.
      await db.execAsync(BACKFILL_GIRA_SQL);
      await db.execAsync(`
      UPDATE order_items SET catalogUnit = unit WHERE catalogUnit IS NULL;
      UPDATE order_items SET catalogPrice = price WHERE catalogPrice IS NULL;
    `);

      await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
    });
  } finally {
    await db.execAsync(`PRAGMA foreign_keys = ON;`);
  }
}
