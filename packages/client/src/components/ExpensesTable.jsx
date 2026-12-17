import { fmtDate, fmtMoney, platformLabel, sumExpenses } from '../lib/format.js';
import { DeleteButton, Num } from './ui.jsx';

// Блок «Расходы» (общий для HomePage и TestDataPage): заголовок, подсказка и таблица с итогами.
// Если передан onDelete(row) — добавляется колонка «Удалить».
const ExpensesTable = ({ rows, onDelete, hint }) => {
  const totals = sumExpenses(rows);

  return (
    <>
      <h2 className="title is-4">Расходы</h2>
      {hint ? <p className="is-size-7 has-text-grey mb-2">{hint}</p> : null}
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
              {onDelete ? <th /> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{fmtDate(r.date)}</td>
                <td>{platformLabel(r.marketplace)}</td>
                <td>{r.product}</td>
                <Num>{fmtMoney(r.commission)}</Num>
                <Num>{fmtMoney(r.logistics)}</Num>
                <Num>{fmtMoney(r.advertising)}</Num>
                <Num>{fmtMoney(r.total)}</Num>
                {onDelete ? (
                  <td className="has-text-right">
                    <DeleteButton confirmText="Удалить запись?" onClick={() => onDelete(r)} />
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={3}>Итого</th>
              <th className="has-text-right">{fmtMoney(totals.commission)}</th>
              <th className="has-text-right">{fmtMoney(totals.logistics)}</th>
              <th className="has-text-right">{fmtMoney(totals.advertising)}</th>
              <th className="has-text-right">{fmtMoney(totals.total)}</th>
              {onDelete ? <th /> : null}
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
};

export default ExpensesTable;
