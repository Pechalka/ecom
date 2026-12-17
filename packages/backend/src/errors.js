// Ошибка с HTTP-статусом: сервис бросает её, error-middleware в server.js отдаёт клиенту.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
