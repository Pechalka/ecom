import { fmtDate, fmtMoney, platformLabel } from '../../lib/format.js';
import { DeleteButton, Num } from '../../components/ui.jsx';

// Блок «Продажи»: заголовок, подсказка и плоская таблица с итогом по выручке.
// Если передан onDelete(row) — добавляется колонка «Удалить».
const SalesListTable = ({ rows, onDelete }) => {
  const total = rows.reduce((sum, r) => sum + r.revenue, 0);

  return (
    <>
      <h2 className="title is-4">Продажи</h2>
      <p className="is-size-7 has-text-grey mb-2">Удаление продажи также удаляет связанные с ней расходы.</p>
      <div className="table-container">
        <table className="table is-fullwidth is-striped is-narrow">
          <thead>
            <tr>
              <th>Дата</th>
              <th>Площадка</th>
              <th>Товар</th>
              <th className="has-text-right">Кол-во</th>
              <th className="has-text-right">Цена</th>
              <th className="has-text-right">Выручка</th>
              {onDelete ? <th /> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{fmtDate(r.date)}</td>
                <td>{platformLabel(r.marketplace)}</td>
                <td>{r.product}</td>
                <Num>{r.qty}</Num>
                <Num>{fmtMoney(r.unitPrice)}</Num>
                <Num>{fmtMoney(r.revenue)}</Num>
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
              <th colSpan={5}>Итого</th>
              <th className="has-text-right">{fmtMoney(total)}</th>
              {onDelete ? <th /> : null}
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
};

export default SalesListTable;
