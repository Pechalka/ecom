import { fmtMoney } from '../../lib/format.js';
import { Num } from '../../components/ui.jsx';

// Блок «Остатки»: заголовок секции + остатки и их стоимость по FIFO; итоги считаются по строкам.
const StockTable = ({ rows }) => {
  const totalQty = rows.reduce((sum, r) => sum + r.qty, 0);
  const totalValue = rows.reduce((sum, r) => sum + r.value, 0);

  return (
    <>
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
            {rows.map((r) => (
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
              <th className="has-text-right">{totalQty} шт</th>
              <th className="has-text-right">{fmtMoney(totalValue)}</th>
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
};

export default StockTable;
