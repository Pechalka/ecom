// EXPIM backend: HTTP-слой (express). Расчёты и SQL — в report.js, FIFO — в fifo.js.
import express from 'express';
import { existsSync } from 'node:fs';
import { DB_PATH, getDb } from './db.js';
import { getReport, getTestData } from './report.js';

const PORT = Number(process.env.PORT ?? 5100);

// ---------- HTTP ----------

const app = express();
app.use(express.json());

app.get('/api/ping', (_req, res) => {
  res.json({ ok: true, service: 'EXPIM backend', message: 'Бэкенд на связи', time: new Date().toISOString() });
});

// Аналитика для главной страницы: KPI, своды, остатки, продажи, расходы за период.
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

// Данные для страницы тестовых данных: товары и операции (поступления, продажи, расходы).
app.get('/api/test-data', (_req, res) => {
  try {
    res.json(getTestData());
  } catch (e) {
    console.error('[test-data] GET /api/test-data:', e);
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

if (!existsSync(DB_PATH)) {
  console.warn('[backend] БД не найдена — выполни: pnpm --filter backend seed');
}

app.listen(PORT, () => {
  console.log(`[backend] http://localhost:${PORT}`);
});
