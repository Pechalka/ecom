// Форматирование значений для отображения и общие расчёты (чистые функции, без React).

const PLATFORM_LABELS = { ozon: 'Ozon', wb: 'WB' };

export const platformLabel = (code) => PLATFORM_LABELS[code] ?? code;

export const fmtMoney = (n) =>
  `${Number(n ?? 0).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽`;

export const fmtPct = (n) =>
  `${Number(n ?? 0).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} %`;

export const fmtDate = (iso) => (iso ? iso.split('-').reverse().join('.') : '');

export const todayIso = () => new Date().toISOString().slice(0, 10);

// Итоги по строкам расходов: комиссия, логистика, реклама, всего.
export const sumExpenses = (rows) =>
  rows.reduce(
    (acc, r) => ({
      commission: acc.commission + r.commission,
      logistics: acc.logistics + r.logistics,
      advertising: acc.advertising + r.advertising,
      total: acc.total + r.total,
    }),
    { commission: 0, logistics: 0, advertising: 0, total: 0 },
  );
