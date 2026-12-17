import { useRef, useState } from 'react';
import { api } from '../../api.js';
import ExpensesTable from '../../components/ExpensesTable.jsx';
import { ErrorBanner, PageHeader } from '../../components/ui.jsx';
import ByPlatformTable from './ByPlatformTable.jsx';
import ByProductTable from './ByProductTable.jsx';
import KpiCards from './KpiCards.jsx';
import PeriodPicker from './PeriodPicker.jsx';
import SalesTable from './SalesTable.jsx';
import StockTable from './StockTable.jsx';
import { useLoad } from '../../hooks/useLoad.js';

const HomePage = () => {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  // По умолчанию выбираем пресет «За месяц» (от последней даты с данными) — один раз при открытии.
  const defaultApplied = useRef(false);

  const { data: report, loading, error } = useLoad(async () => {
    const payload = await api.getReport({ from, to });
    if (!defaultApplied.current && payload.range?.max) {
      defaultApplied.current = true;
      const max = payload.range.max;
      setFrom(`${max.slice(0, 7)}-01`);
      setTo(max);
      return null; // промежуточный отчёт «за всё время» не показываем — сразу грузим месяц
    }
    return payload;
  }, [from, to]);

  if (!report) {
    return (
      <section>
        <PageHeader title="Аналитика" />
        {error ? <ErrorBanner>Ошибка: {error}</ErrorBanner> : <p>Загрузка...</p>}
      </section>
    );
  }

  const { kpi, byProduct, byPlatform, stock, sales, expenses } = report;

  return (
    <section>
      <PageHeader title="Аналитика" subtitle="Выручка, себестоимость (FIFO), расходы, прибыль, остатки" />

      <PeriodPicker
        from={from}
        to={to}
        maxDate={report.range?.max ?? null}
        loading={loading}
        error={error}
        onChange={(nextFrom, nextTo) => {
          setFrom(nextFrom);
          setTo(nextTo);
        }}
      />

      <KpiCards kpi={kpi} />

      <ByProductTable rows={byProduct} kpi={kpi} />
      <ByPlatformTable rows={byPlatform} kpi={kpi} />
      <StockTable rows={stock} />
      <SalesTable sales={sales} kpi={kpi} />
      <ExpensesTable rows={expenses} />
    </section>
  );
};

export default HomePage;
