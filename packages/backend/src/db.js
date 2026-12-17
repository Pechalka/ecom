// Подключение к SQLite (встроенный node:sqlite): единое ленивое соединение.
import { DatabaseSync } from 'node:sqlite';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export const DB_PATH = process.env.DB_PATH ?? resolve(__dirname, '../data.db');

let db = null;

export const getDb = () => {
  if (!db) {
    db = new DatabaseSync(DB_PATH);
    db.exec('PRAGMA foreign_keys = ON');
  }
  return db;
};
