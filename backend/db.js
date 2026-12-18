const { DatabaseSync } = require('node:sqlite');
const crypto = require('crypto');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'bugs.db');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    role          TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    UNIQUE (name, role)
  );

  CREATE TABLE IF NOT EXISTS software (
    id     INTEGER PRIMARY KEY AUTOINCREMENT,
    name   TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'Активно'
  );

  CREATE TABLE IF NOT EXISTS bugs (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    steps       TEXT NOT NULL,              -- JSON-массив строк
    priority    TEXT NOT NULL DEFAULT 'Medium',
    status      TEXT NOT NULL DEFAULT 'Новый',
    assignee    TEXT,
    software_id INTEGER REFERENCES software(id),
    created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const actual = crypto.scryptSync(password, salt, 32);
  return crypto.timingSafeEqual(actual, Buffer.from(hash, 'hex'));
}

const count = (table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;

if (count('users') === 0) {
  const ins = db.prepare('INSERT INTO users (id, name, role, password_hash) VALUES (?, ?, ?, ?)');
  ins.run(1, 'Иван', 'Разработчик', hashPassword('123'));
  ins.run(2, 'Анна', 'Тестировщик', hashPassword('123'));
}

if (count('software') === 0) {
  const ins = db.prepare('INSERT INTO software (id, name, status) VALUES (?, ?, ?)');
  ins.run(1, 'Магазин заказов', 'Активно');
  ins.run(2, 'Личный кабинет', 'Активно');
  ins.run(3, 'Архив курса', 'Архив');
}

// миграция старой бд
const bugCols = db.prepare('PRAGMA table_info(bugs)').all().map((c) => c.name);
if (!bugCols.includes('software_id')) {
  db.exec('ALTER TABLE bugs ADD COLUMN software_id INTEGER REFERENCES software(id)');
}
if (bugCols.includes('software')) {
  db.exec('INSERT OR IGNORE INTO software (name) SELECT DISTINCT software FROM bugs');
  db.exec('UPDATE bugs SET software_id = (SELECT id FROM software WHERE name = bugs.software) WHERE software_id IS NULL');
  db.exec('ALTER TABLE bugs DROP COLUMN software');
}

if (count('bugs') === 0) {
  const ins = db.prepare(
    `INSERT INTO bugs (id, title, priority, status, description, steps, assignee, software_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
  );
  ins.run(18, 'Кнопка Подтвердить заказ не работает', 'Blocker', 'Новый', 'по нажатию ничего не происходит',
    JSON.stringify(['войти', 'положить товар', 'нажать Подтвердить заказ']), null);
  ins.run(17, 'Пустая корзина', 'High', 'В работе', 'После добавления товара корзина остаётся пустой',
    JSON.stringify(['добавить товар', 'перейти в корзину']), 'Анна');
  ins.run(12, 'Неверная сумма', 'Medium', 'На проверке', 'Итоговая сумма считается неправильно',
    JSON.stringify(['добавить несколько товаров', 'проверить сумму']), null);
}

module.exports = { db, verifyPassword };