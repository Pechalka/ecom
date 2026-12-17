import { useState } from 'react';
import { api } from '../../api.js';
import { todayIso } from '../../lib/format.js';
import { Field, FormRow } from '../../components/ui.jsx';

// Форма добавления поступления: сама создаёт запись и сообщает родителю об успехе/ошибке.
const PurchaseForm = ({ products, onCreated, onError }) => {
  const [form, setForm] = useState({ date: todayIso(), productId: '', qty: '', unitPrice: '' });
  const [saving, setSaving] = useState(false);

  const setField = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    onError(null);
    setSaving(true);
    try {
      await api.createPurchase({
        date: form.date,
        productId: Number(form.productId),
        qty: Number(form.qty),
        unitPrice: Number(form.unitPrice),
      });
      setForm({ date: form.date, productId: '', qty: '', unitPrice: '' });
      onCreated();
    } catch (err) {
      onError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="box" onSubmit={handleSubmit}>
      <h3 className="title is-6 mb-3">Добавить поступление</h3>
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
        <Field label="Цена закупки">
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
        <Field label={null}>
          <button className="button is-primary" type="submit" disabled={saving}>
            + Поступление
          </button>
        </Field>
      </FormRow>
    </form>
  );
};

export default PurchaseForm;
