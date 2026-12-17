// API-слой: fetch-обёртка и функции эндпоинтов бэкенда (все URL в одном месте).

// fetch-обёртка: JSON-ответ или Error с текстом ошибки бэкенда.
const request = async (url, { method = 'GET', body } = {}) => {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.error || `HTTP ${res.status}`);
  return payload;
};

const toQuery = (params) => {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) qs.set(key, value);
  });
  return qs.toString();
};

export const api = {
  getReport: ({ from, to } = {}) => request(`/api/report?${toQuery({ from, to })}`),
  getTestData: () => request('/api/test-data'),
  clearTestData: () => request('/api/test-data', { method: 'DELETE' }),

  listProducts: () => request('/api/products'),
  createProduct: (name) => request('/api/products', { method: 'POST', body: { name } }),
  deleteProduct: (id) => request(`/api/products/${id}`, { method: 'DELETE' }),

  createPurchase: (data) => request('/api/purchases', { method: 'POST', body: data }),
  deletePurchase: (id) => request(`/api/purchases/${id}`, { method: 'DELETE' }),

  createSale: (data) => request('/api/sales', { method: 'POST', body: data }),
  deleteSale: (id) => request(`/api/sales/${id}`, { method: 'DELETE' }),

  deleteExpense: (id) => request(`/api/expenses/${id}`, { method: 'DELETE' }),
};
