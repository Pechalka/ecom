import { fmtMoney, fmtPct } from '../../lib/format.js';

// KPI-карточки периода: выручка, себестоимость (FIFO), расходы, прибыль, маржинальность.
const KpiCards = ({ kpi }) => (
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
);

export default KpiCards;
