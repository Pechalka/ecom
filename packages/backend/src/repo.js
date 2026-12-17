// Работа с БД: весь SQL и транзакции. Без бизнес-логики и HTTP.
import { getDb } from './db.js';
import { round2 } from './utils.js';

const withTransaction = (fn) => {
  const d = getDb();
  d.exec('BEGIN');
  try {
    const result = fn(d);
    d.exec('COMMIT');
    return result;
  } catch (e) {
    d.exec('ROLLBACK');
    throw e;
  }
};

// ---------- Товары ----------

export const listProducts = () => getDb().prepare('SELECT id, name FROM products ORDER BY id').all();

export const findProduct = (id) => getDb().prepare('SELECT id FROM products WHERE id = ?').get(id);

export const countProductUsage = (id) =>
  getDb()
    .prepare(
      `SELECT (SELECT COUNT(*) FROM purchases WHERE product_id = ?)
            + (SELECT COUNT(*) FROM sales WHERE product_id = ?)
            + (SELECT COUNT(*) FROM expenses WHERE product_id = ?) AS cnt`,
    )
    .get(id, id, id).cnt;

export const insertProduct = (name) =>
  Number(getDb().prepare('INSERT INTO products (name) VALUES (?)').run(name).lastInsertRowid);

export const deleteProduct = (id) =>
  withTransaction((d) => {
    d.prepare('DELETE FROM product_marketplace_ids WHERE product_id = ?').run(id);
    d.prepare('DELETE FROM products WHERE id = ?').run(id);
  });

// ---------- Поступления ----------

export const insertPurchase = ({ date, productId, qty, unitPrice }) =>
  Number(
    getDb()
      .prepare('INSERT INTO purchases (date, product_id, qty, unit_price) VALUES (?, ?, ?, ?)')
      .run(date, productId, qty, unitPrice).lastInsertRowid,
  );

// Возвращает число удалённых строк (0 — не найдено).
export const deletePurchase = (id) =>
  getDb().prepare('DELETE FROM purchases WHERE id = ?').run(id).changes;

// Поступления за период (или за всё время, если from/to = null).
export const listPurchases = (from, to) => {
  const PURCHASES_SQL = `
    SELECT pu.id, pu.date, pu.product_id, p.name AS product, pu.qty, pu.unit_price,
           pu.qty * pu.unit_price AS amount
    FROM purchases pu
    JOIN products p ON p.id = pu.product_id
    WHERE (? IS NULL OR pu.date >= ?) AND (? IS NULL OR pu.date <= ?)
    ORDER BY pu.date, pu.id
  `;
  return getDb().prepare(PURCHASES_SQL).all(from, from, to, to).map((p) => ({
    id: p.id,
    date: p.date,
    productId: p.product_id,
    product: p.product,
    qty: p.qty,
    unitPrice: p.unit_price,
    amount: round2(p.amount),
  }));
};

// Партии для FIFO по всей истории до конца периода (<= to).
export const listFifoPurchases = (to) =>
  getDb()
    .prepare('SELECT id, date, product_id, qty, unit_price FROM purchases WHERE (? IS NULL OR date <= ?) ORDER BY date, id')
    .all(to, to);

// ---------- Продажи ----------

// Создаёт продажу и (если заданы) её расходы в одной транзакции; возвращает id продажи.
export const insertSaleWithExpenses = ({
  date, marketplace, productId, qty, unitPrice, commission, logistics, advertising,
}) =>
  withTransaction((d) => {
    const info = d
      .prepare('INSERT INTO sales (date, marketplace, product_id, qty, unit_price) VALUES (?, ?, ?, ?, ?)')
      .run(date, marketplace, productId, qty, unitPrice);
    const saleId = Number(info.lastInsertRowid);
    if (commission || logistics || advertising) {
      d.prepare(
        'INSERT INTO expenses (sale_id, marketplace, product_id, commission, logistics, advertising) VALUES (?, ?, ?, ?, ?, ?)',
      ).run(saleId, marketplace, productId, commission, logistics, advertising);
    }
    return saleId;
  });

// Удаляет продажу вместе с её расходами; возвращает число удалённых продаж (0 — не найдена).
export const deleteSaleCascade = (id) =>
  withTransaction((d) => {
    d.prepare('DELETE FROM expenses WHERE sale_id = ?').run(id);
    return d.prepare('DELETE FROM sales WHERE id = ?').run(id).changes;
  });

// Продажи за период для аналитики: + товар + расходы; выручка и расходы считаются в SQL.
export const listReportSales = (from, to) => {
  const SALES_REPORT_SQL = `
    SELECT s.id, s.date, s.marketplace, s.product_id, p.name AS product,
           s.qty, s.unit_price,
           s.qty * s.unit_price AS revenue,
           COALESCE(e.commission, 0) AS commission,
           COALESCE(e.logistics, 0) AS logistics,
           COALESCE(e.advertising, 0) AS advertising,
           COALESCE(e.commission, 0) + COALESCE(e.logistics, 0) + COALESCE(e.advertising, 0) AS expenses
    FROM sales s
    JOIN products p ON p.id = s.product_id
    LEFT JOIN expenses e ON e.sale_id = s.id
    WHERE (? IS NULL OR s.date >= ?) AND (? IS NULL OR s.date <= ?)
    ORDER BY s.date, s.id
  `;
  return getDb().prepare(SALES_REPORT_SQL).all(from, from, to, to);
};

// Продажи без FIFO и расходов — только для страницы тестовых данных (список + удаление).
export const listTestSales = () => {
  const TEST_SALES_SQL = `
    SELECT s.id, s.date, s.marketplace, s.product_id, p.name AS product,
           s.qty, s.unit_price
    FROM sales s
    JOIN products p ON p.id = s.product_id
    ORDER BY s.date, s.id
  `;
  return getDb().prepare(TEST_SALES_SQL).all().map((s) => ({
    id: s.id,
    date: s.date,
    marketplace: s.marketplace,
    productId: s.product_id,
    product: s.product,
    qty: s.qty,
    unitPrice: s.unit_price,
    revenue: round2(s.qty * s.unit_price),
  }));
};

// Продажи для FIFO по всей истории до конца периода (<= to).
export const listFifoSales = (to) =>
  getDb()
    .prepare('SELECT id, date, product_id, qty, unit_price FROM sales WHERE (? IS NULL OR date <= ?) ORDER BY date, id')
    .all(to, to);

// ---------- Расходы ----------

// Возвращает число удалённых строк (0 — не найдено).
export const deleteExpense = (id) =>
  getDb().prepare('DELETE FROM expenses WHERE id = ?').run(id).changes;

// Расходы за период (или за всё время, если from/to = null); дата наследуется от продажи.
export const listExpenses = (from, to) => {
  const EXPENSES_SQL = `
    SELECT e.id, e.marketplace, p.name AS product,
           e.commission, e.logistics, e.advertising,
           e.commission + e.logistics + e.advertising AS total,
           s.date AS date
    FROM expenses e
    JOIN sales s ON s.id = e.sale_id
    JOIN products p ON p.id = e.product_id
    WHERE (? IS NULL OR s.date >= ?) AND (? IS NULL OR s.date <= ?)
    ORDER BY s.date, e.id
  `;
  return getDb().prepare(EXPENSES_SQL).all(from, from, to, to).map((e) => ({
    id: e.id,
    date: e.date,
    marketplace: e.marketplace,
    product: e.product,
    commission: e.commission,
    logistics: e.logistics,
    advertising: e.advertising,
    total: round2(e.total),
  }));
};

// ---------- Общее ----------

// Границы всех дат операций (без фильтра периода) — для пресетов «За день» / «За месяц».
export const loadRange = () => {
  const row = getDb()
    .prepare(
      `SELECT MIN(d) AS min, MAX(d) AS max
       FROM (SELECT date AS d FROM purchases UNION ALL SELECT date AS d FROM sales)`,
    )
    .get();
  return { min: row.min ?? null, max: row.max ?? null };
};

// Полная очистка операций (расходы, продажи, поступления) одной транзакцией.
export const clearOperations = () =>
  withTransaction((d) => {
    d.exec('DELETE FROM expenses; DELETE FROM sales; DELETE FROM purchases;');
  });
