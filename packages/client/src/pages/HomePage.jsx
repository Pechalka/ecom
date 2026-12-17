import { Fragment, useEffect, useRef, useState } from 'react';
import { Field, Num, fmtDate, fmtMoney, fmtPct, platformLabel, request } from '../ui.jsx';

const HomePage = () => {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  // По умолчанию выбираем пресет «За месяц» (от последней даты с данными) — один раз при открытии.
  const defaultApplied = useRef(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const qs = new URLSearchParams();
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    (async () => {
      try {
        const payload = await request(`/api/report?${qs.toString()}`);
        if (!active) return;
        if (!defaultApplied.current && payload.range?.max) {
          defaultApplied.current = true;
          const max = payload.range.max;
          setFrom(`${max.slice(0, 7)}-01`);
          setTo(max);
          return; // промежуточный отчёт «за всё время» не показываем — сразу грузим месяц
        }
        setReport(payload);
        setError(null);
        setLoading(false);
      } catch (e) {
        if (!active) return;
        setError(e.message);
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [from, to]);

  if (loading && !report) {
    return (
      <section>
        <h1 className="title">Аналитика</h1>
        <p>Загрузка...</p>
      </section>
    );
  }

  if (error && !report) {
    return (
      <section>
        <h1 className="title">Аналитика</h1>
        <div className="notification is-danger">Ошибка: {error}</div>
      </section>
    );
  }

  const { kpi, byProduct, byPlatform, stock, sales, expenses } = report;
  const maxDate = report.range?.max ?? null;
  const dayPreset = maxDate ? { from: maxDate, to: maxDate } : null;
  const monthPreset = maxDate ? { from: `${maxDate.slice(0, 7)}-01`, to: maxDate } : null;
  const isActivePreset = (preset) => Boolean(preset) && from === preset.from && to === preset.to;
  const stockTotalQty = stock.reduce((sum, r) => sum + r.qty, 0);
  const stockTotalValue = stock.reduce((sum, r) => sum + r.value, 0);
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
      <h1 className="title">Аналитика</h1>
      <p className="subtitle">Выручка, себестоимость (FIFO), расходы, прибыль, остатки</p>

      <div className="box">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <Field label="Период с">
            <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="по">
            <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          {loading ? <p className="mb-3 has-text-grey">Обновление...</p> : null}
          {error ? <p className="mb-3 has-text-danger">Ошибка: {error}</p> : null}
        </div>
        <div className="buttons">
          <button
            className={`button is-small${isActivePreset(dayPreset) ? ' is-info is-light' : ''}`}
            type="button"
            disabled={!dayPreset}
            title={dayPreset ? fmtDate(dayPreset.from) : 'Нет данных'}
            onClick={() => {
              setFrom(dayPreset.from);
              setTo(dayPreset.to);
            }}
          >
            За день
          </button>
          <button
            className={`button is-small${isActivePreset(monthPreset) ? ' is-info is-light' : ''}`}
            type="button"
            disabled={!monthPreset}
            title={monthPreset ? `${fmtDate(monthPreset.from)} — ${fmtDate(monthPreset.to)}` : 'Нет данных'}
            onClick={() => {
              setFrom(monthPreset.from);
              setTo(monthPreset.to);
            }}
          >
            За месяц
          </button>
          <button
            className={`button is-small${!from && !to ? ' is-info is-light' : ''}`}
            type="button"
            onClick={() => {
              setFrom('');
              setTo('');
            }}
          >
            Всё время
          </button>
        </div>
      </div>

      <div className="columns is-mobile is-multiline">
        {[
          ['Выручка', fmtMoney(kpi.revenue)],
          ['Себестоимость (FIFO)', fmtMoney(kpi.cogs)],
          ['Расходы', fmtMoney(kpi.expenses)],
          ['Прибыль', fmtMoney(kpi.profit)],
          ['Маржинальность', fmtPct(kpi.margin)],
        ].map(([label, value]) => (
          <div className="column" key={label}>
            <div className="box has-text-centered">
              <p className="heading">{label}</p>
              <p className="title is-5">{value}</p>
            </div>
          </div>
        ))}
      </div>

      <h2 className="title is-4">По товарам</h2>
      <div className="table-container">
        <table className="table is-fullwidth is-striped is-narrow">
          <thead>
            <tr>
              <th>Товар</th>
              <th className="has-text-right">Выручка</th>
              <th className="has-text-right">Себестоимость</th>
              <th className="has-text-right">Расходы</th>
              <th className="has-text-right">Прибыль</th>
              <th className="has-text-right">Маржа</th>
            </tr>
          </thead>
          <tbody>
            {byProduct.map((r) => (
              <tr key={r.productId}>
                <td>{r.product}</td>
                <Num>{fmtMoney(r.revenue)}</Num>
                <Num>{fmtMoney(r.cogs)}</Num>
                <Num>{fmtMoney(r.expenses)}</Num>
                <Num>{fmtMoney(r.profit)}</Num>
                <Num>{fmtPct(r.margin)}</Num>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th>Итого</th>
              <th className="has-text-right">{fmtMoney(kpi.revenue)}</th>
              <th className="has-text-right">{fmtMoney(kpi.cogs)}</th>
              <th className="has-text-right">{fmtMoney(kpi.expenses)}</th>
              <th className="has-text-right">{fmtMoney(kpi.profit)}</th>
              <th className="has-text-right">{fmtPct(kpi.margin)}</th>
            </tr>
          </tfoot>
        </table>
      </div>

      <h2 className="title is-4">По площадкам</h2>
      <div className="table-container">
        <table className="table is-fullwidth is-striped is-narrow">
          <thead>
            <tr>
              <th>Площадка</th>
              <th className="has-text-right">Выручка</th>
              <th className="has-text-right">Себестоимость</th>
              <th className="has-text-right">Расходы</th>
              <th className="has-text-right">Прибыль</th>
              <th className="has-text-right">Маржа</th>
            </tr>
          </thead>
          <tbody>
            {byPlatform.map((r) => (
              <tr key={r.marketplace}>
                <td>{platformLabel(r.marketplace)}</td>
                <Num>{fmtMoney(r.revenue)}</Num>
                <Num>{fmtMoney(r.cogs)}</Num>
                <Num>{fmtMoney(r.expenses)}</Num>
                <Num>{fmtMoney(r.profit)}</Num>
                <Num>{fmtPct(r.margin)}</Num>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th>Итого</th>
              <th className="has-text-right">{fmtMoney(kpi.revenue)}</th>
              <th className="has-text-right">{fmtMoney(kpi.cogs)}</th>
              <th className="has-text-right">{fmtMoney(kpi.expenses)}</th>
              <th className="has-text-right">{fmtMoney(kpi.profit)}</th>
              <th className="has-text-right">{fmtPct(kpi.margin)}</th>
            </tr>
          </tfoot>
        </table>
      </div>

      <h2 className="title is-4">Остатки</h2>
      <div className="table-container">
        <table className="table is-fullwidth is-striped is-narrow">
          <thead>
            <tr>
              <th>Товар</th>
              <th className="has-text-right">Количество</th>
              <th className="has-text-right">Стоимость (FIFO)</th>
            </tr>
          </thead>
          <tbody>
            {stock.map((r) => (
              <tr key={r.productId}>
                <td>{r.product}</td>
                <Num>{r.qty} шт</Num>
                <Num>{fmtMoney(r.value)}</Num>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th>Итого</th>
              <th className="has-text-right">{stockTotalQty} шт</th>
              <th className="has-text-right">{fmtMoney(stockTotalValue)}</th>
            </tr>
          </tfoot>
        </table>
      </div>

      <h2 className="title is-4">Продажи</h2>
      <p className="is-size-7 has-text-grey mb-2">Клик по строке — детализация FIFO и расходов.</p>
      <div className="table-container">
        <table className="table is-fullwidth is-striped is-hoverable is-narrow">
          <thead>
            <tr>
              <th>Дата</th>
              <th>Площадка</th>
              <th>Товар</th>
              <th className="has-text-right">Кол-во</th>
              <th className="has-text-right">Цена</th>
              <th className="has-text-right">Выручка</th>
              <th className="has-text-right">Себестоимость</th>
              <th className="has-text-right">Расходы</th>
              <th className="has-text-right">Прибыль</th>
              <th className="has-text-right">Маржа</th>
            </tr>
          </thead>
          <tbody>
            {sales.map((s) => (
              <Fragment key={s.id}>
                <tr
                  onClick={() => setExpandedId(expandedId === s.id ? null : s.id)}
                  style={{ cursor: 'pointer' }}
                >
                  <td>{fmtDate(s.date)}</td>
                  <td>{platformLabel(s.marketplace)}</td>
                  <td>{s.product}</td>
                  <Num>{s.qty}</Num>
                  <Num>{fmtMoney(s.unitPrice)}</Num>
                  <Num>{fmtMoney(s.revenue)}</Num>
                  <Num>{fmtMoney(s.cogs)}</Num>
                  <Num>{fmtMoney(s.expenses)}</Num>
                  <Num>{fmtMoney(s.profit)}</Num>
                  <Num>{fmtPct(s.margin)}</Num>
                </tr>
                {expandedId === s.id && (
                  <tr>
                    <td colSpan={10}>
                      <div className="content is-small">
                        <p>
                          <strong>FIFO:</strong>{' '}
                          {s.layers.length
                            ? s.layers.map((l, i) => (
                                <span key={`${l.purchaseId}-${i}`}>
                                  {i > 0 && ' + '}
                                  {fmtDate(l.date)}: {l.qty} шт × {fmtMoney(l.unitPrice)} = {fmtMoney(l.amount)}
                                </span>
                              ))
                            : 'нет списаний'}
                          {' '}→ себестоимость {fmtMoney(s.cogs)}
                        </p>
                        <p>
                          <strong>Расходы:</strong> комиссия {fmtMoney(s.commission)} + логистика{' '}
                          {fmtMoney(s.logistics)} + реклама {fmtMoney(s.advertising)} = {fmtMoney(s.expenses)}
                        </p>
                        <p>
                          <strong>Прибыль:</strong> {fmtMoney(s.revenue)} − {fmtMoney(s.cogs)} −{' '}
                          {fmtMoney(s.expenses)} = {fmtMoney(s.profit)} ({fmtPct(s.margin)})
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={5}>Итого</th>
              <th className="has-text-right">{fmtMoney(kpi.revenue)}</th>
              <th className="has-text-right">{fmtMoney(kpi.cogs)}</th>
              <th className="has-text-right">{fmtMoney(kpi.expenses)}</th>
              <th className="has-text-right">{fmtMoney(kpi.profit)}</th>
              <th className="has-text-right">{fmtPct(kpi.margin)}</th>
            </tr>
          </tfoot>
        </table>
      </div>

      <h2 className="title is-4">Расходы</h2>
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
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
};

export default HomePage;
