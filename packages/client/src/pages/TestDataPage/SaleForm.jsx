import { useState } from 'react';
import { api } from '../../api.js';
import { todayIso } from '../../lib/format.js';
import { Field, FormRow } from '../../components/ui.jsx';

const emptyFields = () => ({
  productId: '',
  qty: '',
  unitPrice: '',
  commission: '',
  logistics: '',
  advertising: '',
});

// Форма добавления продажи (расходы создаются вместе с продажей).
const SaleForm = ({ products, onCreated, onError }) => {
  const [form, setForm] = useState({ date: todayIso(), marketplace: 'ozon', ...emptyFields() });
  const [saving, setSaving] = useState(false);

  const setField = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    onError(null);
    setSaving(true);
    try {
      await api.createSale({
        date: form.date,
        marketplace: form.marketplace,
        productId: Number(form.productId),
        qty: Number(form.qty),
        unitPrice: Number(form.unitPrice),
        commission: Number(form.commission) || 0,
        logistics: Number(form.logistics) || 0,
        advertising: Number(form.advertising) || 0,
      });
      setForm({ date: form.date, marketplace: form.marketplace, ...emptyFields() });
      onCreated();
    } catch (err) {
      onError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="box" onSubmit={handleSubmit}>
      <h3 className="title is-6 mb-3">Добавить продажу</h3>
      <FormRow>
        <Field label="Дата">
          <input
            className="input"
            type="date"
            required
            value={form.date}
            onChange={setField('date')}
          />
        </Field>
        <Field label="Площадка">
          <div className="select">
            <select value={form.marketplace} onChange={setField('marketplace')}>
              <option value="ozon">Ozon</option>
              <option value="wb">WB</option>
            </select>
          </div>
        </Field>
        <Field label="Товар">
          <div className="select">
            <select required value={form.productId} onChange={setField('productId')}>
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
            value={form.qty}
            onChange={setField('qty')}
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
            value={form.unitPrice}
            onChange={setField('unitPrice')}
            style={{ width: 120 }}
          />
        </Field>
        <Field label="Комиссия">
          <input
            className="input"
            type="number"
            min="0"
            step="0.01"
            value={form.commission}
            onChange={setField('commission')}
            style={{ width: 110 }}
          />
        </Field>
        <Field label="Логистика">
          <input
            className="input"
            type="number"
            min="0"
            step="0.01"
            value={form.logistics}
            onChange={setField('logistics')}
            style={{ width: 110 }}
          />
        </Field>
        <Field label="Реклама">
          <input
            className="input"
            type="number"
            min="0"
            step="0.01"
            value={form.advertising}
            onChange={setField('advertising')}
            style={{ width: 110 }}
          />
        </Field>
        <Field label={null}>
          <button className="button is-primary" type="submit" disabled={saving}>
            + Продажа
          </button>
        </Field>
      </FormRow>
    </form>
  );
};

export default SaleForm;
