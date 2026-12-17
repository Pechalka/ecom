// EXPIM backend: сборка приложения (express): JSON, роуты /api, обработка ошибок.
// Слои: server.js (сборка) → routes.js (HTTP, async) → service.js (логика, async) → repo.js (SQL) + report.js/fifo.js (расчёты).
// Express 5 сам передаёт rejected promise из async-хендлеров в error-middleware ниже.
import express from 'express';
import { existsSync } from 'node:fs';
import { DB_PATH } from './db.js';
import routes from './routes.js';

const PORT = Number(process.env.PORT ?? 5100);

// ---------- HTTP ----------

const app = express();
app.use(express.json());
app.use('/api', routes);

// Единый обработчик ошибок: сервис бросает HttpError(status) — отдаём его текст клиенту;
// неожиданные ошибки (500) логируем и не раскрываем внутренние детали.
app.use((err, req, res, _next) => {
  const status = err.status ?? 500;
  if (status >= 500) {
    console.error(`[api] ${req.method} ${req.originalUrl}:`, err);
    return res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
  res.status(status).json({ error: err.message });
});

if (!existsSync(DB_PATH)) {
  console.warn('[backend] БД не найдена — выполни: pnpm --filter backend seed');
}

app.listen(PORT, () => {
  console.log(`[backend] http://localhost:${PORT}`);
});
