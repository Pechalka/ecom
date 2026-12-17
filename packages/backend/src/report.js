// Расчёты отчёта (чистые функции): строки продаж с FIFO-себестоимостью, своды, остатки.
import { round2 } from './utils.js';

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

// Остатки по FIFO-партиям на конец периода — по всем товарам справочника.
export const buildStock = (products, fifo) =>
  products.map((p) => {
    const st = fifo.stock.get(p.id) ?? { qty: 0, value: 0 };
    return { productId: p.id, product: p.name, qty: st.qty, value: round2(st.value) };
  });
