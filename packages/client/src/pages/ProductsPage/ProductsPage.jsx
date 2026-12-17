import { useState } from 'react';
import { api } from '../../api.js';
import ProductForm from './ProductForm.jsx';
import { DeleteButton, ErrorBanner, PageHeader } from '../../components/ui.jsx';
import { useLoad } from '../../hooks/useLoad.js';

const ProductsPage = () => {
  const { data, loading, error, reload } = useLoad(() => api.listProducts(), []);
  const [actionError, setActionError] = useState(null);
  const products = data?.products;

  const handleDelete = async (id) => {
    setActionError(null);
    try {
      await api.deleteProduct(id);
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  };

  if (!products) {
    return (
      <section>
        <PageHeader title="Товары" />
        {error ? <ErrorBanner>Ошибка: {error}</ErrorBanner> : <p>Загрузка...</p>}
      </section>
    );
  }

  return (
    <section>
      <PageHeader title="Товары" subtitle="Справочник товаров: используется в поступлениях и продажах" />

      {actionError ? <ErrorBanner>{actionError}</ErrorBanner> : null}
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
                  <DeleteButton confirmText="Удалить товар?" onClick={() => handleDelete(p.id)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ProductForm onCreated={reload} onError={setActionError} />
    </section>
  );
};

export default ProductsPage;
