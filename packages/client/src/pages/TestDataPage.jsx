import { useEffect, useState } from 'react';
import { Field, Num, fmtDate, fmtMoney, platformLabel, request, todayIso } from '../ui.jsx';

const TestDataPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [saving, setSaving] = useState(false);

  const [purchaseForm, setPurchaseForm] = useState({ date: todayIso(), productId: '', qty: '', unitPrice: '' });
  const [saleForm, setSaleForm] = useState({
    date: todayIso(),
    marketplace: 'ozon',
    productId: '',
    qty: '',
    unitPrice: '',
    commission: '',
    logistics: '',
    advertising: '',
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    (async () => {
      try {
        const payload = await request('/api/test-data');
        if (!active) return;
        setData(payload);
        setError(null);
      } catch (e) {
        if (active) setError(e.message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [reloadToken]);

  const reload = () => setReloadToken((t) => t + 1);

  const handlePurchaseSubmit = async (e) => {
    e.preventDefault();
    setActionError(null);
    setSaving(true);
    try {
      await request('/api/purchases', {
        method: 'POST',
        body: {
          date: purchaseForm.date,
          productId: Number(purchaseForm.productId),
          qty: Number(purchaseForm.qty),
          unitPrice: Number(purchaseForm.unitPrice),
        },
      });
      setPurchaseForm({ date: purchaseForm.date, productId: '', qty: '', unitPrice: '' });
      reload();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaleSubmit = async (e) => {
    e.preventDefault();
    setActionError(null);
    setSaving(true);
    try {
      await request('/api/sales', {
        method: 'POST',
        body: {
          date: saleForm.date,
          marketplace: saleForm.marketplace,
          productId: Number(saleForm.productId),
          qty: Number(saleForm.qty),
          unitPrice: Number(saleForm.unitPrice),
          commission: Number(saleForm.commission) || 0,
          logistics: Number(saleForm.logistics) || 0,
          advertising: Number(saleForm.advertising) || 0,
        },
      });
      setSaleForm({
        ...saleForm,
        productId: '',
        qty: '',
        unitPrice: '',
        commission: '',
        logistics: '',
        advertising: '',
      });
      reload();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (url) => {
    if (!window.confirm('Удалить запись?')) return;
    setActionError(null);
    try {
      await request(url, { method: 'DELETE' });
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Удалить все поступления, продажи и расходы? Товары останутся. Действие необратимо.')) return;
    setActionError(null);
    setSaving(true);
    try {
      await request('/api/test-data', { method: 'DELETE' });
      reload();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return (
      <section>
        <h1 className="title">Тестовые данные</h1>
        <p>Загрузка...</p>
      </section>
    );
  }

  if (error && !data) {
    return (
      <section>
        <h1 className="title">Тестовые данные</h1>
        <div className="notification is-danger">Ошибка: {error}</div>
      </section>
    );
  }

  const { purchases, sales, expenses, products } = data;
  const purchasesTotal = purchases.reduce((sum, r) => sum + r.amount, 0);
  const salesTotal = sales.reduce((sum, r) => sum + r.revenue, 0);
  const expenseTotals = expenses.reduce(
    (acc, r) => ({
      commission: acc.commission + r.commission,
      logistics: acc.logistics + r.logistics,
      advertising: acc.advertising + r.advertising,
      total: acc.total + r.total,
    }),
    { commission: 0, logistics: 0, advertising: 0, total: 0 },
  );

  return (
    <section>
      <h1 className="title">Тестовые данные</h1>
      <p className="subtitle">Входные данные прототипа: поступления, продажи, расходы</p>
      <div className="buttons mb-4">
        <button
          className="button is-danger is-light"
          type="button"
          onClick={handleClearAll}
          disabled={saving || (purchases.length === 0 && sales.length === 0 && expenses.length === 0)}
        >
          Удалить все данные
        </button>
      </div>
      {actionError ? <div className="notification is-danger is-light">{actionError}</div> : null}
      {loading ? <p className="has-text-grey">Обновление...</p> : null}

      <h2 className="title is-4">Поступления</h2>
      <div className="table-container">
        <table className="table is-fullwidth is-striped is-narrow">
          <thead>
            <tr>
              <th>Дата</th>
              <th>Товар</th>
              <th className="has-text-right">Кол-во</th>
              <th className="has-text-right">Цена закупки</th>
              <th className="has-text-right">Сумма</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {purchases.map((r) => (
              <tr key={r.id}>
                <td>{fmtDate(r.date)}</td>
                <td>{r.product}</td>
                <Num>{r.qty}</Num>
                <Num>{fmtMoney(r.unitPrice)}</Num>
                <Num>{fmtMoney(r.amount)}</Num>
                <td className="has-text-right">
                  <button
                    className="button is-small is-danger is-light"
                    type="button"
                    onClick={() => handleDelete(`/api/purchases/${r.id}`)}
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={4}>Итого</th>
              <th className="has-text-right">{fmtMoney(purchasesTotal)}</th>
              <th />
            </tr>
          </tfoot>
        </table>
      </div>

      <form className="box" onSubmit={handlePurchaseSubmit}>
        <h3 className="title is-6 mb-3">Добавить поступление</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <Field label="Дата">
            <input
              className="input"
              type="date"
              required
              value={purchaseForm.date}
              onChange={(e) => setPurchaseForm({ ...purchaseForm, date: e.target.value })}
            />
          </Field>
          <Field label="Товар">
            <div className="select">
              <select
                required
                value={purchaseForm.productId}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, productId: e.target.value })}
              >
                <option value="">—</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </Field>
          <Field label="Кол-во">
            <input
              className="input"
              type="number"
              min="1"
              step="1"
              required
              value={purchaseForm.qty}
              onChange={(e) => setPurchaseForm({ ...purchaseForm, qty: e.target.value })}
              style={{ width: 90 }}
            />
          </Field>
          <Field label="Цена закупки">
            <input
              className="input"
              type="number"
              min="0"
              step="0.01"
              required
              value={purchaseForm.unitPrice}
              onChange={(e) => setPurchaseForm({ ...purchaseForm, unitPrice: e.target.value })}
              style={{ width: 120 }}
            />
          </Field>
          <Field label={null}>
            <button className="button is-primary" type="submit" disabled={saving}>
              + Поступление
            </button>
          </Field>
        </div>
      </form>

      <h2 className="title is-4">Продажи</h2>
      <p className="is-size-7 has-text-grey mb-2">Удаление продажи также удаляет связанные с ней расходы.</p>
      <div className="table-container">
        <table className="table is-fullwidth is-striped is-narrow">
          <thead>
            <tr>
              <th>Дата</th>
              <th>Площадка</th>
              <th>Товар</th>
              <th className="has-text-right">Кол-во</th>
              <th className="has-text-right">Цена</th>
              <th className="has-text-right">Выручка</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {sales.map((r) => (
              <tr key={r.id}>
                <td>{fmtDate(r.date)}</td>
                <td>{platformLabel(r.marketplace)}</td>
                <td>{r.product}</td>
                <Num>{r.qty}</Num>
                <Num>{fmtMoney(r.unitPrice)}</Num>
                <Num>{fmtMoney(r.revenue)}</Num>
                <td className="has-text-right">
                  <button
                    className="button is-small is-danger is-light"
                    type="button"
                    onClick={() => handleDelete(`/api/sales/${r.id}`)}
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={5}>Итого</th>
              <th className="has-text-right">{fmtMoney(salesTotal)}</th>
              <th />
            </tr>
          </tfoot>
        </table>
      </div>

      <form className="box" onSubmit={handleSaleSubmit}>
        <h3 className="title is-6 mb-3">Добавить продажу</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <Field label="Дата">
            <input
              className="input"
              type="date"
              required
              value={saleForm.date}
              onChange={(e) => setSaleForm({ ...saleForm, date: e.target.value })}
            />
          </Field>
          <Field label="Площадка">
            <div className="select">
              <select
                value={saleForm.marketplace}
                onChange={(e) => setSaleForm({ ...saleForm, marketplace: e.target.value })}
              >
                <option value="ozon">Ozon</option>
                <option value="wb">WB</option>
              </select>
            </div>
          </Field>
          <Field label="Товар">
            <div className="select">
              <select
                required
                value={saleForm.productId}
                onChange={(e) => setSaleForm({ ...saleForm, productId: e.target.value })}
              >
                <option value="">—</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </Field>
          <Field label="Кол-во">
            <input
              className="input"
              type="number"
              min="1"
              step="1"
              required
              value={saleForm.qty}
              onChange={(e) => setSaleForm({ ...saleForm, qty: e.target.value })}
              style={{ width: 90 }}
            />
          </Field>
          <Field label="Цена за ед.">
            <input
              className="input"
              type="number"
              min="0"
              step="0.01"
              required
              value={saleForm.unitPrice}
              onChange={(e) => setSaleForm({ ...saleForm, unitPrice: e.target.value })}
              style={{ width: 120 }}
            />
          </Field>
          <Field label="Комиссия">
            <input
              className="input"
              type="number"
              min="0"
              step="0.01"
              value={saleForm.commission}
              onChange={(e) => setSaleForm({ ...saleForm, commission: e.target.value })}
              style={{ width: 110 }}
            />
          </Field>
          <Field label="Логистика">
            <input
              className="input"
              type="number"
              min="0"
              step="0.01"
              value={saleForm.logistics}
              onChange={(e) => setSaleForm({ ...saleForm, logistics: e.target.value })}
              style={{ width: 110 }}
            />
          </Field>
          <Field label="Реклама">
            <input
              className="input"
              type="number"
              min="0"
              step="0.01"
              value={saleForm.advertising}
              onChange={(e) => setSaleForm({ ...saleForm, advertising: e.target.value })}
              style={{ width: 110 }}
            />
          </Field>
          <Field label={null}>
            <button className="button is-primary" type="submit" disabled={saving}>
              + Продажа
            </button>
          </Field>
        </div>
      </form>

      <h2 className="title is-4">Расходы</h2>
      <p className="is-size-7 has-text-grey mb-2">
        Расходы добавляются вместе с продажей; удаление строки расходов оставляет продажу без расходов.
      </p>
      <div className="table-container">
        <table className="table is-fullwidth is-striped is-narrow">
          <thead>
            <tr>
              <th>Дата</th>
              <th>Площадка</th>
              <th>Товар</th>
              <th className="has-text-right">Комиссия</th>
              <th className="has-text-right">Логистика</th>
              <th className="has-text-right">Реклама</th>
              <th className="has-text-right">Итого</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {expenses.map((r) => (
              <tr key={r.id}>
                <td>{fmtDate(r.date)}</td>
                <td>{platformLabel(r.marketplace)}</td>
                <td>{r.product}</td>
                <Num>{fmtMoney(r.commission)}</Num>
                <Num>{fmtMoney(r.logistics)}</Num>
                <Num>{fmtMoney(r.advertising)}</Num>
                <Num>{fmtMoney(r.total)}</Num>
                <td className="has-text-right">
                  <button
                    className="button is-small is-danger is-light"
                    type="button"
                    onClick={() => handleDelete(`/api/expenses/${r.id}`)}
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={3}>Итого</th>
              <th className="has-text-right">{fmtMoney(expenseTotals.commission)}</th>
              <th className="has-text-right">{fmtMoney(expenseTotals.logistics)}</th>
              <th className="has-text-right">{fmtMoney(expenseTotals.advertising)}</th>
              <th className="has-text-right">{fmtMoney(expenseTotals.total)}</th>
              <th />
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
};
export default TestDataPage;
