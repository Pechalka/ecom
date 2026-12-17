// Мелкие UI-примитивы, общие для страниц и форм.

// Шапка страницы: один h1 на страницу (в т.ч. в состоянии загрузки/ошибки).
export const PageHeader = ({ title, subtitle }) => (
  <>
    <h1 className="title">{title}</h1>
    {subtitle ? <p className="subtitle">{subtitle}</p> : null}
  </>
);

export const Field = ({ label, children }) => (
  <div className="field mr-3 mb-3">
    {label ? <label className="label is-small">{label}</label> : null}
    <div className="control">{children}</div>
  </div>
);

export const Num = ({ children }) => <td className="has-text-right">{children}</td>;

// Строка полей формы/фильтров: поля идут в ряд с переносом.
export const FormRow = ({ children }) => (
  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end' }}>{children}</div>
);

export const ErrorBanner = ({ children }) =>
  children ? <div className="notification is-danger is-light">{children}</div> : null;

// Кнопка удаления: спрашивает подтверждение и вызывает onClick.
export const DeleteButton = ({ confirmText = 'Удалить?', onClick }) => (
  <button
    className="button is-small is-danger is-light"
    type="button"
    onClick={() => {
      if (window.confirm(confirmText)) onClick();
    }}
  >
    Удалить
  </button>
);
