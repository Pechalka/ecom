// Расчёты отчёта: строки продаж с FIFO-себестоимостью, своды, SQL и сборка полного отчёта.
import { round2 } from './utils.js';
import { getDb } from './db.js';
import { computeFifo } from './fifo.js';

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

// ---------- Хелперы выборок (SQL — рядом с маппингом) ----------

const listProducts = (d) => d.prepare('SELECT id, name FROM products ORDER BY id').all();

// Поступления за период (или за всё время, если from/to = null).
const listPurchases = (d, from, to) => {
  const PURCHASES_SQL = `
    SELECT pu.id, pu.date, pu.product_id, p.name AS product, pu.qty, pu.unit_price,
           pu.qty * pu.unit_price AS amount
    FROM purchases pu
    JOIN products p ON p.id = pu.product_id
    WHERE (? IS NULL OR pu.date >= ?) AND (? IS NULL OR pu.date <= ?)
    ORDER BY pu.date, pu.id
  `;
  return d.prepare(PURCHASES_SQL).all(from, from, to, to).map((p) => ({
    id: p.id,
    date: p.date,
    productId: p.product_id,
    product: p.product,
    qty: p.qty,
    unitPrice: p.unit_price,
    amount: round2(p.amount),
  }));
};

// Расходы за период (или за всё время, если from/to = null).
const listExpenses = (d, from, to) => {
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
  return d.prepare(EXPENSES_SQL).all(from, from, to, to).map((e) => ({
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

// Продажи без FIFO и расходов — только для страницы тестовых данных (список + удаление).
const listTestSales = (d) => {
  const TEST_SALES_SQL = `
    SELECT s.id, s.date, s.marketplace, s.product_id, p.name AS product,
           s.qty, s.unit_price
    FROM sales s
    JOIN products p ON p.id = s.product_id
    ORDER BY s.date, s.id
  `;
  return d.prepare(TEST_SALES_SQL).all().map((s) => ({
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

// FIFO по всей истории до конца периода (<= to): слои зависят от предыдущих списаний.
const loadFifo = (d, to) => {
  const purchases = d
    .prepare('SELECT id, date, product_id, qty, unit_price FROM purchases WHERE (? IS NULL OR date <= ?) ORDER BY date, id')
    .all(to, to);
  const sales = d
    .prepare('SELECT id, date, product_id, qty, unit_price FROM sales WHERE (? IS NULL OR date <= ?) ORDER BY date, id')
    .all(to, to);
  return computeFifo(purchases, sales);
};

// Границы всех дат операций (без фильтра периода) — для пресетов «За день» / «За месяц».
const loadRange = (d) => {
  const row = d
    .prepare(
      `SELECT MIN(d) AS min, MAX(d) AS max
       FROM (SELECT date AS d FROM purchases UNION ALL SELECT date AS d FROM sales)`,
    )
    .get();
  return { min: row.min ?? null, max: row.max ?? null };
};

// Продажи за период для аналитики: + товар + расходы; выручка и расходы считаются в SQL.
const listReportSales = (d, from, to, fifo) => {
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
  return buildSalesReport(d.prepare(SALES_REPORT_SQL).all(from, from, to, to), fifo);
};

// Остатки по FIFO-партиям на конец периода — по всем товарам справочника.
const buildStock = (products, fifo) =>
  products.map((p) => {
    const st = fifo.stock.get(p.id) ?? { qty: 0, value: 0 };
    return { productId: p.id, product: p.name, qty: st.qty, value: round2(st.value) };
  });

// ---------- Эндпоинты ----------

// Аналитика для страницы `/` (HomePage): KPI, своды, остатки, продажи, расходы за период.
export const getReport = ({ from = null, to = null } = {}) => {
  const d = getDb();
  const products = listProducts(d);
  const fifo = loadFifo(d, to);

  const sales = listReportSales(d, from, to, fifo);
  const { kpi, byProduct, byPlatform } = summarize(sales);

  const stock = buildStock(products, fifo);

  console.log('sales ', sales)

  return { 
    period: { from, to }, range: loadRange(d), 

    kpi, 
    byProduct, 
    byPlatform, 

    stock, 
    sales, 
    expenses: listExpenses(d, from, to) 
  };
};

// Данные для страницы `/test-data` (TestDataPage): справочник товаров и операции для показа/удаления.
export const getTestData = () => {
  const d = getDb();
  return {
    products: listProducts(d),
    purchases: listPurchases(d, null, null),
    sales: listTestSales(d),
    expenses: listExpenses(d, null, null),
  };
};

