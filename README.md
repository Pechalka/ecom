# EXPIM — прототип управленческой аналитики

Внутренняя система учёта закупок, продаж на Ozon/WB (FIFO-себестоимость, остатки, KPI, маржа) — тестовое задание EXPIM. ТЗ: `docs/TZ.md`.

## Демо (прод)

**http://189.74.113.19** — Docker Compose: `frontend` (nginx: собранный SPA + proxy `/api`) и `backend` (Express + SQLite в volume `expim-data`).

- `/` — «Аналитика»: период (даты + быстрые пресеты «За день» / «За месяц» / «Всё время»; по умолчанию выбран «За месяц»), KPI (выручка, себестоимость, расходы, прибыль, маржа), своды по товарам и площадкам, остатки, продажи с детализацией FIFO/расходов, расходы.
- `/products` — «Товары»: добавить/удалить товар.
- `/test-data` — «Тестовые данные»: поступления, продажи, расходы — добавление и удаление.

## Запуск локально

```bash
pnpm install
pnpm seed          # создаёт packages/backend/data.db с тестовыми данными из ТЗ
pnpm test          # автотесты FIFO / остатки / прибыль
pnpm dev:backend   # http://localhost:5100
pnpm dev:client    # http://localhost:2100 (Vite, proxy /api -> 5100)
```

Нужен Node.js >= 22.5 (используется встроенный `node:sqlite`).

## Деплой (Docker)

```bash
git clone https://github.com/Pechalka/ecom /opt/expim && cd /opt/expim
docker compose -f deploy/docker-compose.yml up -d --build   # собирает backend и nginx-фронт; первый запуск сам засидит БД
```

Обновление: `git pull && docker compose -f deploy/docker-compose.yml up -d --build`. Логи: `docker compose -f deploy/docker-compose.yml logs -f`. Подробности — в `docs/SOLUTION.md`, раздел «Деплой (Docker)».

## Документация

- `docs/SOLUTION.md` — технические решения: стек, архитектура (Задание №1), структура БД, логика расчётов, SQL, API, деплой в Docker.
- `docs/TASK3.md` — ответы на Задание №3: интеграции, производительность, стабильность, работа с ИИ, улучшения.
- `docs/QUESTIONS.md` — вопросы по ТЗ и принятые по ним решения.
- `docs/TZ.md` — текст тестового задания.
