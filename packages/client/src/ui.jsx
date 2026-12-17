// Общие хелперы форматирования, fetch-обёртка и мелкие UI-компоненты для страниц.

const PLATFORM_LABELS = { ozon: 'Ozon', wb: 'WB' };

export const platformLabel = (code) => PLATFORM_LABELS[code] ?? code;

export const fmtMoney = (n) =>
  `${Number(n ?? 0).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽`;

export const fmtPct = (n) =>
  `${Number(n ?? 0).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} %`;

export const fmtDate = (iso) => (iso ? iso.split('-').reverse().join('.') : '');

export const todayIso = () => new Date().toISOString().slice(0, 10);

export const Field = ({ label, children }) => (
  <div className="field mr-3 mb-3">
    {label ? <label className="label is-small">{label}</label> : null}
    <div className="control">{children}</div>
  </div>
);

export const Num = ({ children }) => <td className="has-text-right">{children}</td>;

// fetch-обёртка: JSON-ответ или Error с текстом ошибки бэкенда.
export const request = async (url, { method = 'GET', body } = {}) => {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.error || `HTTP ${res.status}`);
  return payload;
};
