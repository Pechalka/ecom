import { Fragment, useState } from 'react';
import { fmtDate, fmtMoney, fmtPct, platformLabel } from '../../lib/format.js';
import { Num } from '../../components/ui.jsx';

// Блок «Продажи»: заголовок, подсказка и таблица с раскрываемой по клику детализацией FIFO и расходов.
const SalesTable = ({ sales, kpi }) => {
  const [expandedId, setExpandedId] = useState(null);

  return (
    <>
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
    </>
  );
};

export default SalesTable;
