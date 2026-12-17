// Автотесты ключевой бизнес-логики на данных из ТЗ: FIFO, остатки, прибыль/маржа.
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeFifo } from '../src/fifo.js';
import { buildSalesReport, summarize } from '../src/report.js';

const purchases = [
  { id: 1, date: '2025-12-01', product_id: 1, qty: 1, unit_price: 800 },
  { id: 2, date: '2025-12-03', product_id: 1, qty: 3, unit_price: 1000 },
  { id: 3, date: '2025-12-04', product_id: 2, qty: 5, unit_price: 600 },
];

const sales = [
  { id: 1, date: '2025-12-05', marketplace: 'ozon', product_id: 1, product: 'Товар А', qty: 2, unit_price: 1500, commission: 300, logistics: 100, advertising: 150 },
  { id: 2, date: '2025-12-06', marketplace: 'wb', product_id: 1, product: 'Товар А', qty: 1, unit_price: 1500, commission: 150, logistics: 50, advertising: 100 },
  { id: 3, date: '2025-12-07', marketplace: 'ozon', product_id: 2, product: 'Товар Б', qty: 2, unit_price: 1200, commission: 240, logistics: 120, advertising: 80 },
];

test('FIFO: себестоимость списывается по партиям от ранних к поздним', () => {
  const { saleCogs } = computeFifo(purchases, sales);

  // 05.12 Товар А x2: 1 шт × 800 + 1 шт × 1000 = 1800
  assert.equal(saleCogs.get(1).cogs, 1800);
  assert.deepEqual(
    saleCogs.get(1).layers.map((l) => [l.qty, l.unitPrice, l.amount]),
    [
      [1, 800, 800],
      [1, 1000, 1000],
    ],
  );

  // 06.12 Товар А x1: остаток партии по 1000
  assert.equal(saleCogs.get(2).cogs, 1000);

  // 07.12 Товар Б x2: партия по 600
  assert.equal(saleCogs.get(3).cogs, 1200);
});

test('Остатки после всех операций и их стоимость по FIFO', () => {
  const { stock } = computeFifo(purchases, sales);
  assert.deepEqual(stock.get(1), { productId: 1, qty: 1, value: 1000 });
  assert.deepEqual(stock.get(2), { productId: 2, qty: 3, value: 1800 });
});

test('Прибыль, маржинальность и своды по товарам/площадкам', () => {
  const fifo = computeFifo(purchases, sales);
  const rows = buildSalesReport(sales, fifo);

  assert.deepEqual(
    rows.map((r) => [r.revenue, r.cogs, r.expenses, r.profit, r.margin]),
    [
      [3000, 1800, 550, 650, 21.67],
      [1500, 1000, 300, 200, 13.33],
      [2400, 1200, 440, 760, 31.67],
    ],
  );

  const { kpi, byProduct, byPlatform } = summarize(rows);
  assert.deepEqual(kpi, { revenue: 6900, cogs: 4000, expenses: 1290, profit: 1610, margin: 23.33 });

  assert.deepEqual(byProduct.find((p) => p.productId === 1), {
    productId: 1, product: 'Товар А', revenue: 4500, cogs: 2800, expenses: 850, profit: 850, margin: 18.89,
  });
  assert.deepEqual(byProduct.find((p) => p.productId === 2), {
    productId: 2, product: 'Товар Б', revenue: 2400, cogs: 1200, expenses: 440, profit: 760, margin: 31.67,
  });
  assert.deepEqual(byPlatform.find((p) => p.marketplace === 'ozon'), {
    marketplace: 'ozon', revenue: 5400, cogs: 3000, expenses: 990, profit: 1410, margin: 26.11,
  });
  assert.deepEqual(byPlatform.find((p) => p.marketplace === 'wb'), {
    marketplace: 'wb', revenue: 1500, cogs: 1000, expenses: 300, profit: 200, margin: 13.33,
  });
});
