# SOLUTION.md — технические решения

Все технические решения по проекту фиксируются здесь.
Бизнес-вопросы и вопросы по логике ТЗ — в `docs/QUESTIONS.md`.

## Стек

| Слой | Технологии |
|------|-----------|
| Runtime | Node.js v23.x |
| Пакетный менеджер | pnpm 10.32.1 (workspaces: `packages/*`) |
| Backend | Express 5.3.0 (точная версия, Node ≥ 18; `async`-хендлеры — rejected promise ловятся Express 5 без обёрток), модули в `packages/backend/src/` (`server.js` — HTTP, `report.js` — отчёт и SQL, `fifo.js` — FIFO, `db.js`, `utils.js`), порт 5100, nodemon (dev) |
| БД | SQLite через встроенный модуль `node:sqlite` (без доп. зависимостей), файл `packages/backend/data.db` |
| Seed | `packages/backend/scripts/seed.js` — пересоздаёт схему и заливает тестовые данные из ТЗ |
| Frontend | React 18.2.0, Bulma 1.0.4, Vite ^8.1.1, @vitejs/plugin-react, react-router-dom 7.18.0, порт 2100, proxy `/api` -> `http://localhost:5100` |
| Тесты | встроенный `node:test` (`pnpm test`) |
| Прод | Docker Compose: `frontend` (nginx:1.27-alpine — статика SPA + proxy `/api`) и `backend` (node:23-slim — Express + SQLite), volume `expim-data` |

## Структура проекта

```
EXPIM/
  package.json                 # workspaces packages/*, скрипты dev:backend / dev:client / seed / test
  pnpm-workspace.yaml
  .dockerignore                # остаётся в корне: Docker читает его из корня контекста сборки
  .gitignore
  README.md                    # краткое описание, запуск, деплой
  deploy/
    Dockerfile                 # образ backend (node:23-slim, Express API + SQLite)
    Dockerfile.client          # образ frontend (сборка Vite -> nginx:1.27-alpine)
    nginx.conf                 # nginx: статика SPA + proxy /api -> backend:5100
    docker-compose.yml         # backend + frontend, порт 80, volume expim-data
  docs/
    TZ.md
    SOLUTION.md                # этот файл: технические решения
    TASK3.md                   # ответы на Задание №3 (интеграции, производительность, стабильность, ИИ, улучшения)
    QUESTIONS.md               # бизнес-вопросы и вопросы по логике ТЗ
  packages/
    backend/
      package.json
      data.db                  # создаётся seed-скриптом (не коммитить)
      scripts/seed.js          # схема БД + тестовые данные
      src/server.js            # сборка приложения: express, JSON, роуты /api, error-middleware, listen
      src/routes.js            # контроллеры (HTTP): разбор запроса → сервис → JSON + статус
      src/service.js           # бизнес-логика: валидация, сценарии, getReport/getTestData, HttpError
      src/repo.js              # работа с БД: весь SQL и транзакции
      src/report.js            # чистые расчёты: buildSalesReport, summarize, buildStock
      src/fifo.js              # computeFifo: себестоимость по партиям + остатки
      src/errors.js            # HttpError(status, message)
      src/db.js                # подключение SQLite (node:sqlite), getDb
      src/utils.js             # round2
      test/logic.test.js       # автотесты бизнес-логики (node:test)
    client/
      package.json
      vite.config.js           # порт 2100, proxy /api -> localhost:5100
      index.html
      src/
        main.jsx
        App.jsx                  # роутинг: /, /products, /test-data, навбар
        api.js                   # fetch-обёртка + функции API (все URL бэкенда в одном месте)
        lib/format.js            # форматирование денег/дат/процентов, platformLabel, todayIso, sumExpenses
        hooks/useLoad.js         # загрузка данных: { data, loading, error, reload }
        components/ui.jsx        # Field, Num, FormRow, ErrorBanner, DeleteButton (общее для всех страниц)
        components/ExpensesTable.jsx  # блок «Расходы»: заголовок + таблица с итогами (общая для HomePage и TestDataPage, hint опционален)
        pages/                   # страницы только грузят данные и компонуют блоки; блоки рисуют свой заголовок секции (h2) и подсказку
          HomePage/              # / — аналитика: страница только грузит отчёт и компонует блоки
            HomePage.jsx
            PeriodPicker.jsx      # период + пресеты («За день» / «За месяц» / «Всё время»)
            KpiCards.jsx          # KPI-карточки
            ByProductTable.jsx    # свод по товарам
            ByPlatformTable.jsx   # свод по площадкам
            StockTable.jsx        # остатки и их стоимость (FIFO)
            SalesTable.jsx        # продажи с раскрываемой детализацией FIFO/расходов
          TestDataPage/          # /test-data — данные: списки, формы, удаление/очистка
            TestDataPage.jsx
            PurchasesTable.jsx    # таблица поступлений с итогом
            SalesListTable.jsx    # таблица продаж с итогом
            PurchaseForm.jsx      # форма добавления поступления
            SaleForm.jsx          # форма добавления продажи
          ProductsPage/          # /products — справочник товаров
            ProductsPage.jsx
            ProductForm.jsx       # форма добавления товара
```
```

## Запуск

```bash
pnpm install
pnpm seed          # создаёт packages/backend/data.db и заливает тестовые данные из ТЗ
pnpm test          # автотесты FIFO / остатки / прибыль
pnpm dev:backend   # http://localhost:5100
pnpm dev:client    # http://localhost:2100 (откроется автоматически) -> / (аналитика), /products (товары), /test-data (данные)
```

## Деплой (Docker)

Прод: **http://189.74.113.19** (Ubuntu 24.04, Docker 29 + Compose, без домена/TLS).

Схема: `frontend` (`nginx:1.27-alpine`, порт 80) раздаёт собранный SPA и проксирует `/api/*` → `backend:5100` (`node:23-slim`, Express + `node:sqlite`); БД лежит в volume `expim-data` (`/data/data.db`). При первом старте контейнера, если файла БД ещё нет, выполняется `seed.js`. Наружу публикуется только порт 80, `backend` доступен только внутри compose-сети.

```mermaid
flowchart LR
    user["Браузер"] -->|"http://189.74.113.19 :80"| fe["frontend: nginx<br/>статика SPA + proxy /api"]
    fe -->|/api/*| be["backend: Express :5100"]
    be --> db[("SQLite /data/data.db<br/>volume expim-data")]
```

```bash
# на сервере (один раз)
git clone https://github.com/Pechalka/ecom /opt/expim && cd /opt/expim
docker compose -f deploy/docker-compose.yml up -d --build   # собирает оба образа и поднимает контейнеры; первый старт сам засидит БД
docker compose -f deploy/docker-compose.yml ps
curl -s http://localhost/api/report | head -c 200

# обновление после git push
cd /opt/expim && git pull && docker compose -f deploy/docker-compose.yml up -d --build

# логи / перезапуск / остановка
docker compose -f deploy/docker-compose.yml logs -f
docker compose -f deploy/docker-compose.yml restart
docker compose -f deploy/docker-compose.yml down

# бэкап БД
docker cp expim-backend:/data/data.db ./backup-$(date +%F).db
```

Docker-файлы лежат в `deploy/`; контекст сборки в `deploy/docker-compose.yml` — корень репозитория (`context: ..`), поэтому `.dockerignore` остаётся в корне. Можно запускать и из папки: `cd deploy && docker compose up -d --build`.

Образы собираются на сервере (`docker compose -f deploy/docker-compose.yml up -d --build`), поэтому архитектура хоста не важна; локально проверить так же (нужен свободный порт 80).

Ограничения прода: нет домена и HTTPS (доступ по IP, HTTP); SQLite в одном volume без репликации; сервер 1 vCPU / 2 ГБ RAM — для прототипа достаточно. Следующий шаг — домен + Caddy/nginx с Let's Encrypt.

## Архитектура (Задание №1)

Прототип — единое ядро данных и расчётов, поверх которого подключаются страницы и будущие модули. Слои: SPA-клиент → REST API (`/api/*`) → слой расчётов (FIFO, остатки, KPI) → SQLite. Интеграции с маркетплейсами проектируются как отдельные коннекторы, пишущие в те же таблицы.

```mermaid
flowchart LR
    user["Пользователь"] --> ui["Frontend: React SPA<br/>/ · /products · /test-data"]
    ui -->|"REST /api/*"| api["Backend: Express<br/>CRUD, валидация, /api/report, /api/test-data"]
    api --> calc["Слой расчётов<br/>FIFO, остатки, KPI, маржа"]
    api --> db[("SQLite: products, product_marketplace_ids,<br/>purchases, sales, expenses")]
    calc --> db

    subgraph ext["Задел на развитие (в прототипе не реализовано)"]
        ozon["Коннектор Ozon API"] --> norm["Нормализация,<br/>идемпотентный upsert"]
        wb["Коннектор WB API"] --> norm
        norm -->|"sales, expenses, returns"| db
        db --> mods["Новые модули:<br/>склад, финансы, BI, ИИ-ассистенты"]
        mods --> api
    end
```

### Интеграция с API Ozon и Wildberries

- **Получение данных**: отдельный коннектор на площадку (адаптер), забирает операции по расписанию, пишет сырые ответы в staging-слой и нормализует в доменные таблицы. Сопоставление товаров — через `product_marketplace_ids (marketplace, external_id)`.
- **Повторное получение**: идемпотентный upsert по внешнему ключу операции `(marketplace, external_id)` — повторная загрузка обновляет, а не дублирует записи.
- **Изменения задним числом**: upsert перезаписывает факт; FIFO, остатки и показатели считаются на чтение из фактов, поэтому прошлые периоды пересчитываются автоматически.
- **Контроль полноты**: сверка количества и сумм операций за период с отчётами площадок, журнал загрузок, алерты при ошибках и разрывах в датах.
- **Возвраты**: расширение той же модели — таблица `returns` (ссылка на продажу/товар) уменьшает выручку и/или возвращает партию в остаток.

### Подключение новых модулей

Основа не перерабатывается: новые модули используют те же таблицы ядра и API-слой. Склад — движения по партиям; финансы — платежи и налоги поверх фактов; BI и ИИ-ассистенты читают отчётные функции (`/api/report`, SQL). Модуль — отдельный набор роутов/страниц, не затрагивающий существующие.

### Обоснование ключевых решений

- Нормализованная модель «товар — корень, поступления/продажи/расходы — факты» даёт единый источник правды для аналитики и будущих модулей.
- FIFO считается на чтение из партий (не хранится): «данные задним числом» и правки пересчитываются автоматически; для прототипа объёмов достаточно, при росте — материализация остатков.
- Площадка хранится в продаже строкой (продажа всегда на одной площадке), а разные ID товаров вынесены в `product_marketplace_ids`.
- Расходы привязаны к продаже (`sale_id`) по ТЗ; дубли полей `product_id`/`marketplace` упрощают отчётные запросы.
- SQLite + один Express-файл и React/Vite — минимум зависимостей и локальный запуск; вся работа с БД изолирована в `db.js`/`repo.js`, при росте переносится на PostgreSQL заменой только этого слоя (сервис и роуты уже на `async/await`).

## БД

SQLite через встроенный `node:sqlite`, файл `packages/backend/data.db`. Схема и данные создаются только `scripts/seed.js` (идемпотентно: drop + create + insert); сервер сам данные не создаёт. В сервере включён `PRAGMA foreign_keys = ON` — ссылочная целостность проверяется СУБД. Возвраты (`returns`) в прототипе не реализуются — задел описан в разделе «Архитектура (Задание №1)».

### Структура таблиц (SQL-описание)

```sql
CREATE TABLE products (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

-- ID товара на разных маркетплейсах (у одного товара они разные)
CREATE TABLE product_marketplace_ids (
  product_id  INTEGER NOT NULL REFERENCES products(id),
  marketplace TEXT    NOT NULL,               -- 'ozon' | 'wb'
  external_id TEXT    NOT NULL,               -- ID товара на площадке
  PRIMARY KEY (marketplace, external_id)
);

-- Поступления (партии закупки) — основа расчёта FIFO
CREATE TABLE purchases (
  id         INTEGER PRIMARY KEY,
  date       TEXT    NOT NULL,                -- ISO YYYY-MM-DD
  product_id INTEGER NOT NULL REFERENCES products(id),
  qty        INTEGER NOT NULL,
  unit_price REAL    NOT NULL                 -- цена закупки за единицу
);

-- Продажи на маркетплейсах
CREATE TABLE sales (
  id          INTEGER PRIMARY KEY,
  date        TEXT    NOT NULL,               -- ISO YYYY-MM-DD
  marketplace TEXT    NOT NULL,               -- 'ozon' | 'wb'
  product_id  INTEGER NOT NULL REFERENCES products(id),
  qty         INTEGER NOT NULL,
  unit_price  REAL    NOT NULL                -- цена продажи за единицу
);

-- Финансовые операции: расходы, привязанные к продаже
CREATE TABLE expenses (
  id          INTEGER PRIMARY KEY,
  sale_id     INTEGER NOT NULL REFERENCES sales(id),
  marketplace TEXT    NOT NULL,
  product_id  INTEGER NOT NULL REFERENCES products(id),
  commission  REAL    NOT NULL DEFAULT 0,
  logistics   REAL    NOT NULL DEFAULT 0,
  advertising REAL    NOT NULL DEFAULT 0
);
```

### Схема взаимосвязей

```mermaid
erDiagram
    products ||--o{ product_marketplace_ids : "ID на площадках"
    products ||--o{ purchases : "закупается партиями"
    products ||--o{ sales : "продаётся"
    sales |o--o| expenses : "расходы продажи"

    products {
        INTEGER id PK
        TEXT name "UNIQUE"
    }
    product_marketplace_ids {
        INTEGER product_id FK
        TEXT marketplace "ozon / wb"
        TEXT external_id "ID товара на площадке"
    }
    purchases {
        INTEGER id PK
        TEXT date "ISO YYYY-MM-DD"
        INTEGER product_id FK
        INTEGER qty
        REAL unit_price "цена закупки за ед."
    }
    sales {
        INTEGER id PK
        TEXT date "ISO YYYY-MM-DD"
        TEXT marketplace "ozon / wb"
        INTEGER product_id FK
        INTEGER qty
        REAL unit_price "цена продажи за ед."
    }
    expenses {
        INTEGER id PK
        INTEGER sale_id FK
        TEXT marketplace "ozon / wb"
        INTEGER product_id FK
        REAL commission
        REAL logistics
        REAL advertising
    }
```

### Как связаны поступления, товары, продажи и финансовые операции

- **Товар (`products`)** — корневая сущность; справочник уникальных наименований.
- **Поступление (`purchases`)** ссылается на товар (`product_id → products.id`) и задаёт партию: дату, количество, цену закупки. Из партий по хронологии (`date, id`) и считается себестоимость проданного по FIFO; остаток — непогашенные партии.
- **Продажа (`sales`)** ссылается на товар (`product_id → products.id`); площадка хранится строкой прямо в продаже (`marketplace = 'ozon' | 'wb'`), т.к. продажа всегда происходит на конкретной площадке.
- **Финансовая операция (`expenses`)** относится к конкретной продаже (`sale_id → sales.id`); поля `marketplace` и `product_id` дублируются в ней для удобства отчётных запросов/группировок. Сумма расходов = `commission + logistics + advertising`. Связь «продажа — расходы» 0..1: одна строка расходов на продажу, может отсутствовать (тогда расходы = 0); прототип создаёт её вместе с продажей.
- **ID на площадках (`product_marketplace_ids`)** — сопоставление товара с внешними идентификаторами Ozon/WB (ключ — `(marketplace, external_id)`, у одного товара на разных площадках ID разные). Это задел под интеграции; в прототипе таблица заполняется seed-ом, в UI не редактируется.

### Принятые упрощения по данным

- Даты — `TEXT` в ISO-формате `YYYY-MM-DD` (корректно сортируются и сравниваются в SQL); деньги — `REAL` (для прототипа допустимо; в проде — целые копейки/Decimal).
- FIFO, остатки и прибыль в БД не хранятся — считаются на чтение по фактам, поэтому добавление/удаление операций и «данные задним числом» пересчитываются автоматически, без снапшотов.
- Каскадных `ON DELETE` в DDL нет: удаление продажи вместе с её расходами и удаление неиспользуемого товара вместе с его записями в `product_marketplace_ids` выполняются в коде сервера; товар, использованный в поступлениях/продажах/расходах, удалить нельзя (409).

## Логика расчётов

- **FIFO** считается в JS на чтение (`computeFifo`) по всем фактам хронологически (`date, id`; поступление раньше продажи в ту же дату). Поэтому добавление операций и «данные задним числом» пересчитываются автоматически, без снапшотов.
- **Детализация**: для каждой продажи возвращаются FIFO-слои `layers` (партия, дата, кол-во, цена, сумма).
- **Расходы** — фактические суммы, привязаны к продаже (`expenses.sale_id`): `commission + logistics + advertising`.
- **Прибыль** = `выручка − себестоимость FIFO − расходы`; **маржа** = `прибыль / выручка × 100 %`.
- **Период**: метрики и таблицы операций фильтруются по `[from, to]`; FIFO и остатки считаются на конец периода (`<= to`).

## SQL для отчётности

Отчётный запрос `SALES_REPORT_SQL` в `src/report.js`: продажи + товар + расходы (LEFT JOIN), выручка и расходы считаются в SQL, далее к ним добавляется FIFO-себестоимость:

```sql
SELECT s.id, s.date, s.marketplace, s.product_id, p.name AS product,
       s.qty, s.unit_price,
       s.qty * s.unit_price AS revenue,
       COALESCE(e.commission, 0) AS commission,
       COALESCE(e.logistics, 0) AS logistics,
       COALESCE(e.advertising, 0) AS advertising,
       COALESCE(e.commission, 0) + COALESCE(e.logistics, 0) + COALESCE(e.advertising, 0) AS expenses
FROM sales s
JOIN products p ON p.id = s.product_id
LEFT JOIN expenses e ON e.sale_id = s.id
WHERE (? IS NULL OR s.date >= ?) AND (? IS NULL OR s.date <= ?)
ORDER BY s.date, s.id;
```

## API

- `GET /api/report?from=&to=` — аналитика для главной (`/`): `period`, `range` (минимум/максимум дат всех операций — для пресетов периода), `kpi`, `byProduct`, `byPlatform`, `stock`, `sales` (с FIFO-слоями, расходами, прибылью, маржой), `expenses` (за период). Без `from`/`to` — все данные.
- `GET /api/test-data` — данные для страницы `/test-data`: `products` (`[{ id, name }]`), `purchases` (поступления с `id` и `amount`), `sales` (лёгкие строки: `id`, `date`, `marketplace`, `productId`, `product`, `qty`, `unitPrice`, `revenue` — без FIFO/расходов/прибыли), `expenses` (строки расходов с `id` и `total`).
- `POST /api/purchases` — `{ date, productId, qty, unitPrice }`.
- `POST /api/sales` — `{ date, marketplace, productId, qty, unitPrice, commission?, logistics?, advertising? }` (пустые расходы = 0).
- `GET /api/products` — `{ products: [{ id, name }] }`.
- `POST /api/products` — `{ name }`; пустое имя → 400, дубликат → 409.
- `DELETE /api/products/:id` — удалить товар (404, если нет); если товар используется в поступлениях/продажах/расходах → 409; иначе удаляются его записи в `product_marketplace_ids` и сам товар.
- `DELETE /api/purchases/:id` — удалить поступление (404, если нет).
- `DELETE /api/sales/:id` — удалить продажу вместе с её расходами (404, если нет).
- `DELETE /api/expenses/:id` — удалить строку расходов (продажа остаётся; 404, если нет).
- `DELETE /api/test-data` — очистить все операции (расходы, продажи, поступления) для тестирования; справочник товаров остаётся, `id` новых записей начинаются с 1.
- `GET /api/ping` — проверка связи.

## Принятые технические решения

- Структура и стек взяты из референса `find-work-prod`: pnpm workspaces, два пакета `backend` и `client`.
- Бэкенд разделён по слоям: `server.js` (сборка express + единый error-middleware) → `routes.js` (контроллеры: разбор запроса и HTTP-статус, `async`) → `service.js` (валидация и бизнес-сценарии, бросает `HttpError`, `async/await`) → `repo.js` (весь SQL и транзакции, синхронный) + чистые расчёты `report.js` и `fifo.js`; `db.js` — подключение БД, `utils.js` — утилиты. SQLite через встроенный `node:sqlite`, без внешних зависимостей.
- Express 5.3.0 (точная версия в `package.json`, без `^` — обновления не приезжают неожиданно): rejected promise из `async`-хендлеров сам уходит в error-middleware, обёртки над контроллерами не нужны. `service`/`routes` переведены на `async/await` при синхронном `repo`: `await` синхронных значений работает как обычно, а переезд на PostgreSQL (асинхронный драйвер) сведётся к замене только слоя БД (`db.js` + `repo.js`, плюс `seed`/`docker-compose`) — сервис, роуты, расчёты и клиент не меняются.
- Seed вынесен в отдельный скрипт (`pnpm seed`); тесты — на встроенном `node:test` без БД (чистые функции FIFO/сводов).
- UI: три страницы.
  - `/` («Аналитика», `HomePage.jsx`) — только просмотр: период (даты + пресеты «За день» / «За месяц» / «Всё время» от последней даты с данными; по умолчанию выбран «За месяц») → KPI → по товарам → по площадкам → остатки → продажи (с раскрываемой детализацией FIFO/расходов) → расходы.
  - `/products` («Товары», `ProductsPage.jsx`) — справочник товаров: список, форма добавления по названию, удаление (используемый в операциях товар удалить нельзя — 409).
  - `/test-data` («Тестовые данные», `TestDataPage.jsx`) — входные данные: списки поступлений, продаж и расходов, формы добавления поступления/продажи (расходы — вместе с продажей), удаление строк и кнопка «Удалить все данные» (очищает все операции, товары остаются). После любых изменений список перезагружается из `GET /api/test-data`.
  - `/admin` редиректит на `/`; в навбаре ссылки «Аналитика», «Товары», «Тестовые данные».
