import { round2 } from './utils.js';

// FIFO-расчёт: себестоимость продаж по партиям и остатки склада.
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
