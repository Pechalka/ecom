import { fmtMoney, fmtPct, platformLabel } from '../../lib/format.js';
import { Num } from '../../components/ui.jsx';

// Блок «По площадкам»: заголовок секции + свод за период; итоговая строка — из kpi.
const ByPlatformTable = ({ rows, kpi }) => (
  <>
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
          {rows.map((r) => (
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
  </>
);

export default ByPlatformTable;
