import { useEffect, useState } from 'react';
import { Field, request } from '../ui.jsx';

const ProductsPage = () => {
  const [products, setProducts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    (async () => {
      try {
        const payload = await request('/api/products');
        if (!active) return;
        setProducts(payload.products);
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setActionError(null);
    setSaving(true);
    try {
      await request('/api/products', { method: 'POST', body: { name } });
      setName('');
      reload();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Удалить товар?')) return;
    setActionError(null);
    try {
      await request(`/api/products/${id}`, { method: 'DELETE' });
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  };

  if (loading && !products) {
    return (
      <section>
        <h1 className="title">Товары</h1>
        <p>Загрузка...</p>
      </section>
    );
  }

  if (error && !products) {
    return (
      <section>
        <h1 className="title">Товары</h1>
        <div className="notification is-danger">Ошибка: {error}</div>
      </section>
    );
  }

  return (
    <section>
      <h1 className="title">Товары</h1>
      <p className="subtitle">Справочник товаров: используется в поступлениях и продажах</p>

      {actionError ? <div className="notification is-danger is-light">{actionError}</div> : null}
      {loading ? <p className="has-text-grey">Обновление...</p> : null}

      <div className="table-container">
        <table className="table is-fullwidth is-striped is-narrow">
          <thead>
            <tr>
              <th>ID</th>
              <th>Название</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>{p.id}</td>
                <td>{p.name}</td>
                <td className="has-text-right">
                  <button
                    className="button is-small is-danger is-light"
                    type="button"
                    onClick={() => handleDelete(p.id)}
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form className="box" onSubmit={handleSubmit}>
        <h3 className="title is-6 mb-3">Добавить товар</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end' }}>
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
        </div>
        <p className="is-size-7 has-text-grey">
          Товар, используемый в поступлениях, продажах или расходах, удалить нельзя.
        </p>
      </form>
    </section>
  );
};

export default ProductsPage;
