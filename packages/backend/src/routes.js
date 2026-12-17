// Контроллеры (HTTP): разбор запроса → вызов сервиса → JSON + статус.
// Ошибки не ловим: Express 5 сам передаёт throw/rejected promise из async-хендлеров в error-middleware (server.js).
import { Router } from 'express';
import * as service from './service.js';

const router = Router();

const idParam = (req) => Number(req.params.id);
const queryStr = (v) => (typeof v === 'string' && v ? v : null);

router.get('/ping', (_req, res) => {
  res.json({ ok: true, service: 'EXPIM backend', message: 'Бэкенд на связи', time: new Date().toISOString() });
});

// Аналитика для главной страницы: KPI, своды, остатки, продажи, расходы за период.
router.get('/report', async (req, res) => {
  res.json(await service.getReport({ from: queryStr(req.query.from), to: queryStr(req.query.to) }));
});

// Данные для страницы тестовых данных: товары и операции (поступления, продажи, расходы).
router.get('/test-data', async (_req, res) => {
  res.json(await service.getTestData());
});

// Полная очистка операций (расходы, продажи, поступления) — для тестирования. Товары не удаляем.
router.delete('/test-data', async (_req, res) => {
  res.json(await service.clearTestData());
});

router.get('/products', async (_req, res) => {
  res.json({ products: await service.listProducts() });
});

router.post('/products', async (req, res) => {
  res.status(201).json(await service.createProduct(req.body));
});

router.delete('/products/:id', async (req, res) => {
  res.json(await service.removeProduct(idParam(req)));
});

router.post('/purchases', async (req, res) => {
  res.status(201).json(await service.createPurchase(req.body));
});

router.delete('/purchases/:id', async (req, res) => {
  res.json(await service.removePurchase(idParam(req)));
});

router.post('/sales', async (req, res) => {
  res.status(201).json(await service.createSale(req.body));
});

router.delete('/sales/:id', async (req, res) => {
  res.json(await service.removeSale(idParam(req)));
});

router.delete('/expenses/:id', async (req, res) => {
  res.json(await service.removeExpense(idParam(req)));
});

export default router;
