// EXPIM backend: один файл — express + sqlite (node:sqlite) + FIFO-расчёты.
import express from 'express';
import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH ?? resolve(__dirname, '../data.db');
const PORT = Number(process.env.PORT ?? 5100);

let db = null;
const getDb = () => {
  if (!db) {
    db = new DatabaseSync(DB_PATH);
    db.exec('PRAGMA foreign_keys = ON');
  }
  return db;
};

const round2 = (n) => Math.round(n * 100) / 100;

// ---------- FIFO ----------

// Считает FIFO хронологически (date, id; поступление раньше продажи в ту же дату).
// Возвращает saleCogs: Map(saleId -> { cogs, layers }) и stock: Map(productId -> { productId, qty, value }).
export const computeFifo = (purchases, sales) => {
  const events = [
    ...purchases.map((p) => ({ ...p, kind: 'purchase' })),
    ...sales.map((s) => ({ ...s, kind: 'sale' })),
  ].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.kind !== b.kind) return a.kind === 'purchase' ? -1 : 1;
    return a.id - b.id;
  });

  const batches = new Map();
  const saleCogs = new Map();

  for (const ev of events) {
    if (ev.kind === 'purchase') {
      if (!batches.has(ev.product_id)) batches.set(ev.product_id, []);
      batches.get(ev.product_id).push({
        purchaseId: ev.id,
        date: ev.date,
        qtyLeft: ev.qty,
        unitPrice: ev.unit_price,
      });
      continue;
    }

    let need = ev.qty;
    let cogs = 0;
    const layers = [];
    for (const batch of batches.get(ev.product_id) ?? []) {
      if (need <= 0) break;
      if (batch.qtyLeft <= 0) continue;
      const take = Math.min(need, batch.qtyLeft);
      batch.qtyLeft -= take;
      need -= take;
      const amount = round2(take * batch.unitPrice);
      cogs = round2(cogs + amount);
      layers.push({
        purchaseId: batch.purchaseId,
        date: batch.date,
        qty: take,
        unitPrice: batch.unitPrice,
        amount,
      });
    }
    saleCogs.set(ev.id, { cogs, layers });
  }

  const stock = new Map();
  for (const [productId, list] of batches) {
    const qty = list.reduce((sum, b) => sum + b.qtyLeft, 0);
    const value = round2(list.reduce((sum, b) => sum + b.qtyLeft * b.unitPrice, 0));
    stock.set(productId, { productId, qty, value });
  }

  return { saleCogs, stock };
};

// ---------- Расчёты ----------

// Дополняет продажи (строки из SQL) себестоимостью FIFO, расходами, прибылью и маржой.
export const buildSalesReport = (sales, fifo) =>
  sales.map((s) => {
    const f = fifo.saleCogs.get(s.id) ?? { cogs: 0, layers: [] };
    const revenue = round2(s.qty * s.unit_price);
    const expenses = round2(s.commission + s.logistics + s.advertising);
    const profit = round2(revenue - f.cogs - expenses);
    const margin = revenue > 0 ? round2((profit / revenue) * 100) : 0;
    return {
      id: s.id,
      date: s.date,
      marketplace: s.marketplace,
      productId: s.product_id,
      product: s.product,
      qty: s.qty,
      unitPrice: s.unit_price,
      revenue,
      cogs: f.cogs,
      layers: f.layers,
      commission: s.commission,
      logistics: s.logistics,
      advertising: s.advertising,
      expenses,
      profit,
      margin,
    };
  });

// Сводка: KPI + разрезы по товарам и площадкам.
export const summarize = (sales) => {
  const empty = () => ({ revenue: 0, cogs: 0, expenses: 0, profit: 0 });
  const add = (acc, row) => {
    acc.revenue += row.revenue;
    acc.cogs += row.cogs;
    acc.expenses += row.expenses;
    acc.profit += row.profit;
  };
  const finish = (acc) => ({
    ...acc,
    revenue: round2(acc.revenue),
    cogs: round2(acc.cogs),
    expenses: round2(acc.expenses),
    profit: round2(acc.profit),
    margin: acc.revenue > 0 ? round2((acc.profit / acc.revenue) * 100) : 0,
  });

  const kpi = empty();
  const byProductMap = new Map();
  const byPlatformMap = new Map();

  for (const row of sales) {
    add(kpi, row);
    if (!byProductMap.has(row.productId)) {
      byProductMap.set(row.productId, { productId: row.productId, product: row.product, ...empty() });
    }
    add(byProductMap.get(row.productId), row);
    if (!byPlatformMap.has(row.marketplace)) {
      byPlatformMap.set(row.marketplace, { marketplace: row.marketplace, ...empty() });
    }
    add(byPlatformMap.get(row.marketplace), row);
  }

  return {
    kpi: finish(kpi),
    byProduct: [...byProductMap.values()].map(finish),
    byPlatform: [...byPlatformMap.values()].map(finish),
  };
};

// ---------- SQL для отчётности ----------

// Отчётный SQL-запрос: продажи + товар + расходы; выручка и расходы считаются в SQL.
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

const PURCHASES_SQL = `
  SELECT pu.id, pu.date, pu.product_id, p.name AS product, pu.qty, pu.unit_price,
         pu.qty * pu.unit_price AS amount
  FROM purchases pu
  JOIN products p ON p.id = pu.product_id
  WHERE (? IS NULL OR pu.date >= ?) AND (? IS NULL OR pu.date <= ?)
  ORDER BY pu.date, pu.id
`;

const EXPENSES_SQL = `
  SELECT e.id, e.sale_id, e.marketplace, e.product_id, p.name AS product,
         e.commission, e.logistics, e.advertising,
         e.commission + e.logistics + e.advertising AS total,
         s.date AS date
  FROM expenses e
  JOIN sales s ON s.id = e.sale_id
  JOIN products p ON p.id = e.product_id
  WHERE (? IS NULL OR s.date >= ?) AND (? IS NULL OR s.date <= ?)
  ORDER BY s.date, e.id
`;

// Полный отчёт для страницы /admin: KPI, своды, остатки, операции.
export const getReport = ({ from = null, to = null } = {}) => {
  const d = getDb();
  const products = d.prepare('SELECT id, name FROM products ORDER BY id').all();

  // FIFO считаем по всей истории до конца периода (<= to): слои зависят от предыдущих списаний.
  const purchasesForFifo = d
    .prepare('SELECT id, date, product_id, qty, unit_price FROM purchases WHERE (? IS NULL OR date <= ?) ORDER BY date, id')
    .all(to, to);
  const salesForFifo = d
    .prepare('SELECT id, date, product_id, qty, unit_price FROM sales WHERE (? IS NULL OR date <= ?) ORDER BY date, id')
    .all(to, to);
  const fifo = computeFifo(purchasesForFifo, salesForFifo);

  const sales = buildSalesReport(d.prepare(SALES_REPORT_SQL).all(from, from, to, to), fifo);
  const { kpi, byProduct, byPlatform } = summarize(sales);

  const purchases = d.prepare(PURCHASES_SQL).all(from, from, to, to).map((p) => ({
    id: p.id,
    date: p.date,
    productId: p.product_id,
    product: p.product,
    qty: p.qty,
    unitPrice: p.unit_price,
    amount: round2(p.amount),
  }));

  const expenses = d.prepare(EXPENSES_SQL).all(from, from, to, to).map((e) => ({
    id: e.id,
    saleId: e.sale_id,
    date: e.date,
    marketplace: e.marketplace,
    productId: e.product_id,
    product: e.product,
    commission: e.commission,
    logistics: e.logistics,
    advertising: e.advertising,
    total: round2(e.total),
  }));

  const stock = products.map((p) => {
    const st = fifo.stock.get(p.id) ?? { qty: 0, value: 0 };
    return { productId: p.id, product: p.name, qty: st.qty, value: round2(st.value) };
  });

  // Границы всех дат операций (без фильтра периода) — для пресетов «За день» / «За месяц».
  const rangeRow = d
    .prepare(
      `SELECT MIN(d) AS min, MAX(d) AS max
       FROM (SELECT date AS d FROM purchases UNION ALL SELECT date AS d FROM sales)`,
    )
    .get();
  const range = { min: rangeRow.min ?? null, max: rangeRow.max ?? null };

  return { period: { from, to }, range, products, kpi, byProduct, byPlatform, stock, purchases, sales, expenses };
};

// ---------- HTTP ----------

const app = express();
app.use(express.json());

app.get('/api/ping', (_req, res) => {
  res.json({ ok: true, service: 'EXPIM backend', message: 'Бэкенд на связи', time: new Date().toISOString() });
});

app.get('/api/report', (req, res) => {
  try {
    const from = typeof req.query.from === 'string' && req.query.from ? req.query.from : null;
    const to = typeof req.query.to === 'string' && req.query.to ? req.query.to : null;
    res.json(getReport({ from, to }));
  } catch (e) {
    console.error('[report] GET /api/report:', e);
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/products', (_req, res) => {
  try {
    const products = getDb().prepare('SELECT id, name FROM products ORDER BY id').all();
    res.json({ products });
  } catch (e) {
    console.error('[products] GET /api/products:', e);
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/products', (req, res) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Нужно поле name (непустая строка)' });
      return;
    }
    const info = getDb().prepare('INSERT INTO products (name) VALUES (?)').run(name);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch (e) {
    if (/UNIQUE/i.test(e.message)) {
      res.status(409).json({ error: 'Товар с таким названием уже существует' });
      return;
    }
    console.error('[products] POST /api/products:', e);
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/products/:id', (req, res) => {
  try {
    const d = getDb();
    const id = Number(req.params.id);
    const product = d.prepare('SELECT id FROM products WHERE id = ?').get(id);
    if (!product) {
      res.status(404).json({ error: 'Товар не найден' });
      return;
    }
    const used = d
      .prepare(
        `SELECT (SELECT COUNT(*) FROM purchases WHERE product_id = ?)
              + (SELECT COUNT(*) FROM sales WHERE product_id = ?)
              + (SELECT COUNT(*) FROM expenses WHERE product_id = ?) AS cnt`,
      )
      .get(id, id, id);
    if (used.cnt > 0) {
      res.status(409).json({ error: 'Товар используется в поступлениях, продажах или расходах — удалить нельзя' });
      return;
    }
    d.prepare('DELETE FROM product_marketplace_ids WHERE product_id = ?').run(id);
    d.prepare('DELETE FROM products WHERE id = ?').run(id);
    res.json({ ok: true });
  } catch (e) {
    console.error('[products] DELETE /api/products/:id:', e);
    res.status(500).json({ error: e.message });
  }
});

const PLATFORMS = ['ozon', 'wb'];

app.post('/api/purchases', (req, res) => {
  try {
    const { date, productId, qty, unitPrice } = req.body ?? {};
    const pid = Number(productId);
    const q = Number(qty);
    const price = Number(unitPrice);
    if (!date || !Number.isInteger(pid) || pid <= 0 || !Number.isInteger(q) || q <= 0 || !Number.isFinite(price) || price < 0) {
      res.status(400).json({ error: 'Нужны поля: date, productId, qty (>0), unitPrice (>=0)' });
      return;
    }
    const info = getDb()
      .prepare('INSERT INTO purchases (date, product_id, qty, unit_price) VALUES (?, ?, ?, ?)')
      .run(String(date), pid, q, price);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch (e) {
    console.error('[purchases] POST /api/purchases:', e);
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/sales', (req, res) => {
  try {
    const b = req.body ?? {};
    const pid = Number(b.productId);
    const q = Number(b.qty);
    const price = Number(b.unitPrice);
    const commission = Number(b.commission ?? 0) || 0;
    const logistics = Number(b.logistics ?? 0) || 0;
    const advertising = Number(b.advertising ?? 0) || 0;
    if (
      !b.date ||
      !PLATFORMS.includes(b.marketplace) ||
      !Number.isInteger(pid) ||
      pid <= 0 ||
      !Number.isInteger(q) ||
      q <= 0 ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      res.status(400).json({ error: 'Нужны поля: date, marketplace (ozon|wb), productId, qty (>0), unitPrice (>=0)' });
      return;
    }
    const d = getDb();
    const info = d
      .prepare('INSERT INTO sales (date, marketplace, product_id, qty, unit_price) VALUES (?, ?, ?, ?, ?)')
      .run(String(b.date), b.marketplace, pid, q, price);
    const saleId = Number(info.lastInsertRowid);
    if (commission || logistics || advertising) {
      d.prepare(
        'INSERT INTO expenses (sale_id, marketplace, product_id, commission, logistics, advertising) VALUES (?, ?, ?, ?, ?, ?)',
      ).run(saleId, b.marketplace, pid, commission, logistics, advertising);
    }
    res.status(201).json({ id: saleId });
  } catch (e) {
    console.error('[sales] POST /api/sales:', e);
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/purchases/:id', (req, res) => {
  try {
    const info = getDb().prepare('DELETE FROM purchases WHERE id = ?').run(Number(req.params.id));
    if (info.changes === 0) {
      res.status(404).json({ error: 'Поступление не найдено' });
      return;
    }
    res.json({ ok: true });
  } catch (e) {
    console.error('[purchases] DELETE /api/purchases/:id:', e);
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/sales/:id', (req, res) => {
  try {
    const d = getDb();
    const id = Number(req.params.id);
    const sale = d.prepare('SELECT id FROM sales WHERE id = ?').get(id);
    if (!sale) {
      res.status(404).json({ error: 'Продажа не найдена' });
      return;
    }
    d.prepare('DELETE FROM expenses WHERE sale_id = ?').run(id);
    d.prepare('DELETE FROM sales WHERE id = ?').run(id);
    res.json({ ok: true });
  } catch (e) {
    console.error('[sales] DELETE /api/sales/:id:', e);
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/expenses/:id', (req, res) => {
  try {
    const info = getDb().prepare('DELETE FROM expenses WHERE id = ?').run(Number(req.params.id));
    if (info.changes === 0) {
      res.status(404).json({ error: 'Расходы не найдены' });
      return;
    }
    res.json({ ok: true });
  } catch (e) {
    console.error('[expenses] DELETE /api/expenses/:id:', e);
    res.status(500).json({ error: e.message });
  }
});

const CLIENT_DIST = resolve(__dirname, '../../client/dist');
if (existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get(/^(?!\/api\/).*/, (_req, res) => {
    res.sendFile(resolve(CLIENT_DIST, 'index.html'));
  });
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  if (!existsSync(DB_PATH)) {
    console.warn('[backend] БД не найдена — выполни: pnpm --filter backend seed');
  }
  app.listen(PORT, () => {
    console.log(`[backend] http://localhost:${PORT}`);
  });
}
