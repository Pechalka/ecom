import { useState } from 'react';
import { api } from '../../api.js';
import { Field, FormRow } from '../../components/ui.jsx';

// Форма добавления товара: сама создаёт запись и сообщает родителю об успехе/ошибке.
const ProductForm = ({ onCreated, onError }) => {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    onError(null);
    setSaving(true);
    try {
      await api.createProduct(name);
      setName('');
      onCreated();
    } catch (err) {
      onError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="box" onSubmit={handleSubmit}>
      <h3 className="title is-6 mb-3">Добавить товар</h3>
      <FormRow>
        <Field label="Название">
          <input
            className="input"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{ width: 280 }}
          />
        </Field>
        <Field label={null}>
          <button className="button is-primary" type="submit" disabled={saving}>
            + Товар
          </button>
        </Field>
      </FormRow>
      <p className="is-size-7 has-text-grey">
        Товар, используемый в поступлениях, продажах или расходах, удалить нельзя.
      </p>
    </form>
  );
};

export default ProductForm;
