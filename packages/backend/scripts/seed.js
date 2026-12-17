// Seed-скрипт: пересоздаёт packages/backend/data.db и заливает тестовые данные из ТЗ.
// Запуск: pnpm --filter backend seed (или DB_PATH=/tmp/test.db node scripts/seed.js)
import { DatabaseSync } from 'node:sqlite';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH ?? resolve(__dirname, '../data.db');

const db = new DatabaseSync(DB_PATH);

db.exec(`
  DROP TABLE IF EXISTS expenses;
  DROP TABLE IF EXISTS sales;
  DROP TABLE IF EXISTS purchases;
  DROP TABLE IF EXISTS product_marketplace_ids;
  DROP TABLE IF EXISTS products;

  CREATE TABLE products (
    id   INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
  );

  CREATE TABLE product_marketplace_ids (
    product_id  INTEGER NOT NULL REFERENCES products(id),
    marketplace TEXT    NOT NULL,
    external_id TEXT    NOT NULL,
    PRIMARY KEY (marketplace, external_id)
  );

  CREATE TABLE purchases (
    id         INTEGER PRIMARY KEY,
    date       TEXT    NOT NULL,
    product_id INTEGER NOT NULL REFERENCES products(id),
    qty        INTEGER NOT NULL,
    unit_price REAL    NOT NULL
  );

  CREATE TABLE sales (
    id          INTEGER PRIMARY KEY,
    date        TEXT    NOT NULL,
    marketplace TEXT    NOT NULL,
    product_id  INTEGER NOT NULL REFERENCES products(id),
    qty         INTEGER NOT NULL,
    unit_price  REAL    NOT NULL
  );

  CREATE TABLE expenses (
    id          INTEGER PRIMARY KEY,
    sale_id     INTEGER NOT NULL REFERENCES sales(id),
    marketplace TEXT    NOT NULL,
    product_id  INTEGER NOT NULL REFERENCES products(id),
    commission  REAL    NOT NULL DEFAULT 0,
    logistics   REAL    NOT NULL DEFAULT 0,
    advertising REAL    NOT NULL DEFAULT 0
  );
`);

const products = [
  { id: 1, name: 'Товар А' },
  { id: 2, name: 'Товар Б' },
];

const productMarketplaceIds = [
  { product_id: 1, marketplace: 'ozon', external_id: 'OZ-A' },
  { product_id: 1, marketplace: 'wb', external_id: 'WB-A' },
  { product_id: 2, marketplace: 'ozon', external_id: 'OZ-B' },
  { product_id: 2, marketplace: 'wb', external_id: 'WB-B' },
];

const purchases = [
  { date: '2025-12-01', product_id: 1, qty: 1, unit_price: 800 },
  { date: '2025-12-03', product_id: 1, qty: 3, unit_price: 1000 },
  { date: '2025-12-04', product_id: 2, qty: 5, unit_price: 600 },
];

const sales = [
  { date: '2025-12-05', marketplace: 'ozon', product_id: 1, qty: 2, unit_price: 1500 },
  { date: '2025-12-06', marketplace: 'wb', product_id: 1, qty: 1, unit_price: 1500 },
  { date: '2025-12-07', marketplace: 'ozon', product_id: 2, qty: 2, unit_price: 1200 },
];

const expenses = [
  { sale_id: 1, marketplace: 'ozon', product_id: 1, commission: 300, logistics: 100, advertising: 150 },
  { sale_id: 2, marketplace: 'wb', product_id: 1, commission: 150, logistics: 50, advertising: 100 },
  { sale_id: 3, marketplace: 'ozon', product_id: 2, commission: 240, logistics: 120, advertising: 80 },
];

const insertProduct = db.prepare('INSERT INTO products (id, name) VALUES (?, ?)');
for (const p of products) insertProduct.run(p.id, p.name);

const insertMarketplaceId = db.prepare(
  'INSERT INTO product_marketplace_ids (product_id, marketplace, external_id) VALUES (?, ?, ?)',
);
for (const m of productMarketplaceIds) insertMarketplaceId.run(m.product_id, m.marketplace, m.external_id);

const insertPurchase = db.prepare(
  'INSERT INTO purchases (date, product_id, qty, unit_price) VALUES (?, ?, ?, ?)',
);
for (const p of purchases) insertPurchase.run(p.date, p.product_id, p.qty, p.unit_price);

const insertSale = db.prepare(
  'INSERT INTO sales (date, marketplace, product_id, qty, unit_price) VALUES (?, ?, ?, ?, ?)',
);
for (const s of sales) insertSale.run(s.date, s.marketplace, s.product_id, s.qty, s.unit_price);

const insertExpense = db.prepare(
  'INSERT INTO expenses (sale_id, marketplace, product_id, commission, logistics, advertising) VALUES (?, ?, ?, ?, ?, ?)',
);
for (const e of expenses) {
  insertExpense.run(e.sale_id, e.marketplace, e.product_id, e.commission, e.logistics, e.advertising);
}

db.close();

console.log(
  `[seed] ${DB_PATH}: ${products.length} товаров, ${productMarketplaceIds.length} ID площадок, ` +
    `${purchases.length} поступлений, ${sales.length} продаж, ${expenses.length} строк расходов`,
);
