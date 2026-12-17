import { fmtDate } from '../../lib/format.js';
import { Field, FormRow } from '../../components/ui.jsx';

// Выбор периода и пресеты («За день» / «За месяц» / «Всё время»); maxDate — последняя дата с данными.
const PeriodPicker = ({ from, to, maxDate, loading, error, onChange }) => {
  const dayPreset = maxDate ? { from: maxDate, to: maxDate } : null;
  const monthPreset = maxDate ? { from: `${maxDate.slice(0, 7)}-01`, to: maxDate } : null;
  // Пресеты — данные: одна разметка кнопки и одно правило подсветки активного.
  const presets = [
    { label: 'За день', range: dayPreset, title: dayPreset ? fmtDate(dayPreset.from) : '' },
    {
      label: 'За месяц',
      range: monthPreset,
      title: monthPreset ? `${fmtDate(monthPreset.from)} — ${fmtDate(monthPreset.to)}` : '',
    },
    { label: 'Всё время', range: { from: '', to: '' }, title: 'За всё время' },
  ];
  const isActivePreset = (preset) => Boolean(preset) && from === preset.from && to === preset.to;

  return (
    <div className="box">
      <FormRow>
        <Field label="Период с">
          <input
            className="input"
            type="date"
            value={from}
            onChange={(e) => onChange(e.target.value, to)}
          />
        </Field>
        <Field label="по">
          <input
            className="input"
            type="date"
            value={to}
            onChange={(e) => onChange(from, e.target.value)}
          />
        </Field>
        {loading ? <p className="mb-3 has-text-grey">Обновление...</p> : null}
        {error ? <p className="mb-3 has-text-danger">Ошибка: {error}</p> : null}
      </FormRow>
      <div className="buttons">
        {presets.map(({ label, range, title }) => (
          <button
            key={label}
            className={`button is-small${isActivePreset(range) ? ' is-info is-light' : ''}`}
            type="button"
            disabled={!range}
            title={range ? title : 'Нет данных'}
            onClick={() => onChange(range.from, range.to)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
};

export default PeriodPicker;
