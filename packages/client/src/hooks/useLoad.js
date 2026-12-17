import { useCallback, useEffect, useState } from 'react';

// Загружает данные fetcher'ом и даёт состояние загрузки/ошибки + reload().
// fetcher вызывается при монтировании, при изменении deps и после reload().
// Если fetcher вернул null/undefined, данные не обновляются (полезно,
// когда загрузка лишь подготавливает параметры для следующего запроса).
export const useLoad = (fetcher, deps = []) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    (async () => {
      try {
        const payload = await fetcher();
        if (!active) return;
        if (payload != null) setData(payload);
        setError(null);
      } catch (e) {
        if (active) setError(e.message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [...deps, reloadToken]);

  const reload = useCallback(() => setReloadToken((t) => t + 1), []);

  return { data, loading, error, reload };
};
