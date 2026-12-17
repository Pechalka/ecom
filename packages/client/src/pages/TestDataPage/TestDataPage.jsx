import { useState } from 'react';
import { api } from '../../api.js';
import ExpensesTable from '../../components/ExpensesTable.jsx';
import PurchaseForm from './PurchaseForm.jsx';
import PurchasesTable from './PurchasesTable.jsx';
import SaleForm from './SaleForm.jsx';
import SalesListTable from './SalesListTable.jsx';
import { ErrorBanner, PageHeader } from '../../components/ui.jsx';
import { useLoad } from '../../hooks/useLoad.js';

const TestDataPage = () => {
  const { data, loading, error, reload } = useLoad(() => api.getTestData(), []);
  const [actionError, setActionError] = useState(null);
  const [clearing, setClearing] = useState(false);

  // Выполняет действие (API-запрос), затем перезагружает данные страницы; ошибку показывает баннером.
  const runAction = async (fn, ...args) => {
    setActionError(null);
    try {
      await fn(...args);
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Удалить все поступления, продажи и расходы? Товары останутся. Действие необратимо.')) return;
    setClearing(true);
    await runAction(api.clearTestData);
    setClearing(false);
  };

  if (!data) {
    return (
      <section>
        <PageHeader title="Тестовые данные" />
        {error ? <ErrorBanner>Ошибка: {error}</ErrorBanner> : <p>Загрузка...</p>}
      </section>
    );
  }

  const { purchases, sales, expenses, products } = data;

  return (
    <section>
      <PageHeader title="Тестовые данные" subtitle="Входные данные прототипа: поступления, продажи, расходы" />
      <div className="buttons mb-4">
        <button
          className="button is-danger is-light"
          type="button"
          onClick={handleClearAll}
          disabled={clearing || (purchases.length === 0 && sales.length === 0 && expenses.length === 0)}
        >
          Удалить все данные
        </button>
      </div>
      {actionError ? <ErrorBanner>{actionError}</ErrorBanner> : null}
      {loading ? <p className="has-text-grey">Обновление...</p> : null}

      <PurchasesTable rows={purchases} onDelete={(r) => runAction(api.deletePurchase, r.id)} />

      <PurchaseForm products={products} onCreated={reload} onError={setActionError} />

      <SalesListTable rows={sales} onDelete={(r) => runAction(api.deleteSale, r.id)} />

      <SaleForm products={products} onCreated={reload} onError={setActionError} />

      <ExpensesTable
        rows={expenses}
        hint="Расходы добавляются вместе с продажей; удаление строки расходов оставляет продажу без расходов."
        onDelete={(r) => runAction(api.deleteExpense, r.id)}
      />
    </section>
  );
};

export default TestDataPage;
