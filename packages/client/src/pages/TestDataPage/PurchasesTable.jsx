import { fmtDate, fmtMoney } from '../../lib/format.js';
import { DeleteButton, Num } from '../../components/ui.jsx';

// Блок «Поступления»: заголовок и таблица с итогом по сумме.
// Если передан onDelete(row) — добавляется колонка «Удалить».
const PurchasesTable = ({ rows, onDelete }) => {
  const total = rows.reduce((sum, r) => sum + r.amount, 0);

  return (
    <>
      <h2 className="title is-4">Поступления</h2>
      <div className="table-container">
        <table className="table is-fullwidth is-striped is-narrow">
          <thead>
            <tr>
              <th>Дата</th>
              <th>Товар</th>
              <th className="has-text-right">Кол-во</th>
              <th className="has-text-right">Цена закупки</th>
              <th className="has-text-right">Сумма</th>
              {onDelete ? <th /> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{fmtDate(r.date)}</td>
                <td>{r.product}</td>
                <Num>{r.qty}</Num>
                <Num>{fmtMoney(r.unitPrice)}</Num>
                <Num>{fmtMoney(r.amount)}</Num>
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
              <th colSpan={4}>Итого</th>
              <th className="has-text-right">{fmtMoney(total)}</th>
              {onDelete ? <th /> : null}
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
};

export default PurchasesTable;
