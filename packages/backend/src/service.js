// Бизнес-логика: валидация входных данных, сценарии, сборка отчёта. HTTP-кодов не знает — бросает HttpError.
// Функции async: слой БД (repo) может быть синхронным (SQLite, node:sqlite) или асинхронным (PostgreSQL) — сервис не меняется.
import { HttpError } from './errors.js';
import { computeFifo } from './fifo.js';
import { buildSalesReport, buildStock, summarize } from './report.js';
import * as repo from './repo.js';

const PLATFORMS = ['ozon', 'wb'];

// Хелперы валидации: название само объясняет правило, условия читаются по смыслу.
const isPositiveInt = (n) => Number.isInteger(n) && n > 0;
const isNonNegative = (n) => Number.isFinite(n) && n >= 0;

// ---------- Товары ----------

export const listProducts = async () => repo.listProducts();

export const createProduct = async (body) => {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name) throw new HttpError(400, 'Нужно поле name (непустая строка)');
  try {
    return { id: await repo.insertProduct(name) };
  } catch (e) {
    if (/UNIQUE/i.test(e.message)) throw new HttpError(409, 'Товар с таким названием уже существует');
    throw e;
  }
};

export const removeProduct = async (id) => {
  if (!(await repo.findProduct(id))) throw new HttpError(404, 'Товар не найден');
  if ((await repo.countProductUsage(id)) > 0) {
    throw new HttpError(409, 'Товар используется в поступлениях, продажах или расходах — удалить нельзя');
  }
  await repo.deleteProduct(id);
  return { ok: true };
};

// ---------- Поступления ----------

export const createPurchase = async (body) => {
  const { date, productId, qty, unitPrice } = body ?? {};
  const pid = Number(productId);
  const q = Number(qty);
  const price = Number(unitPrice);
  if (!date || !isPositiveInt(pid) || !isPositiveInt(q) || !isNonNegative(price)) {
    throw new HttpError(400, 'Нужны поля: date, productId, qty (>0), unitPrice (>=0)');
  }
  return { id: await repo.insertPurchase({ date: String(date), productId: pid, qty: q, unitPrice: price }) };
};

export const removePurchase = async (id) => {
  if ((await repo.deletePurchase(id)) === 0) throw new HttpError(404, 'Поступление не найдено');
  return { ok: true };
};

// ---------- Продажи ----------

export const createSale = async (body) => {
  const b = body ?? {};
  const pid = Number(b.productId);
  const q = Number(b.qty);
  const price = Number(b.unitPrice);
  const commission = Number(b.commission ?? 0) || 0;
  const logistics = Number(b.logistics ?? 0) || 0;
  const advertising = Number(b.advertising ?? 0) || 0;
  if (!b.date || !PLATFORMS.includes(b.marketplace) || !isPositiveInt(pid) || !isPositiveInt(q) || !isNonNegative(price)) {
    throw new HttpError(400, 'Нужны поля: date, marketplace (ozon|wb), productId, qty (>0), unitPrice (>=0)');
  }
  const id = await repo.insertSaleWithExpenses({
    date: String(b.date),
    marketplace: b.marketplace,
    productId: pid,
    qty: q,
    unitPrice: price,
    commission,
    logistics,
    advertising,
  });
  return { id };
};

export const removeSale = async (id) => {
  if ((await repo.deleteSaleCascade(id)) === 0) throw new HttpError(404, 'Продажа не найдена');
  return { ok: true };
};

// ---------- Расходы ----------

export const removeExpense = async (id) => {
  if ((await repo.deleteExpense(id)) === 0) throw new HttpError(404, 'Расходы не найдены');
  return { ok: true };
};

// ---------- Тестовые данные ----------

export const clearTestData = async () => {
  await repo.clearOperations();
  return { ok: true };
};

// ---------- Отчёт ----------

// Аналитика для страницы `/` (HomePage): KPI, своды, остатки, продажи, расходы за период.
export const getReport = async ({ from = null, to = null } = {}) => {
  // FIFO по всей истории до конца периода (<= to): слои зависят от предыдущих списаний.
  const [products, fifoPurchases, fifoSales, reportSales, range, expenses] = await Promise.all([
    repo.listProducts(),
    repo.listFifoPurchases(to),
    repo.listFifoSales(to),
    repo.listReportSales(from, to),
    repo.loadRange(),
    repo.listExpenses(from, to),
  ]);
  const fifo = computeFifo(fifoPurchases, fifoSales);

  const sales = buildSalesReport(reportSales, fifo);
  const { kpi, byProduct, byPlatform } = summarize(sales);

  return {
    period: { from, to },
    range,
    kpi,
    byProduct,
    byPlatform,
    stock: buildStock(products, fifo),
    sales,
    expenses,
  };
};

// Данные для страницы `/test-data` (TestDataPage): справочник товаров и операции для показа/удаления.
export const getTestData = async () => {
  const [products, purchases, sales, expenses] = await Promise.all([
    repo.listProducts(),
    repo.listPurchases(null, null),
    repo.listTestSales(),
    repo.listExpenses(null, null),
  ]);
  return { products, purchases, sales, expenses };
};
