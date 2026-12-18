const { createClient } = require('@libsql/client');
const crypto = require('crypto');
const path = require('path');

// Облако: TURSO_DATABASE_URL (libsql://...) + TURSO_AUTH_TOKEN.
// Если переменных нет — локальный файл bugs.db (удобно для разработки).
const REMOTE = Boolean(process.env.TURSO_DATABASE_URL);
const client = createClient({
  url: process.env.TURSO_DATABASE_URL || 'file:' + (process.env.DB_PATH || path.join(__dirname, 'bugs.db')),
  authToken: process.env.TURSO_AUTH_TOKEN,
});

async function all(sql, args = []) {
  const r = await client.execute({ sql, args });
  return r.rows.map((row) => ({ ...row }));
}
async function get(sql, args = []) {
  return (await all(sql, args))[0];
}
async function run(sql, args = []) {
  const r = await client.execute({ sql, args });
  return { lastInsertRowid: Number(r.lastInsertRowid), changes: r.rowsAffected };
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const actual = crypto.scryptSync(password, salt, 32);
  return crypto.timingSafeEqual(actual, Buffer.from(hash, 'hex'));
}

const count = async (table) => (await get(`SELECT COUNT(*) AS n FROM ${table}`)).n;


async function init() {
  if (!REMOTE) await client.execute('PRAGMA foreign_keys = ON');

  await client.executeMultiple(`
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

  if ((await count('users')) === 0) {
    await run('INSERT INTO users (id, name, role, password_hash) VALUES (?, ?, ?, ?)', [1, 'Иван', 'Разработчик', hashPassword('123')]);
    await run('INSERT INTO users (id, name, role, password_hash) VALUES (?, ?, ?, ?)', [2, 'Анна', 'Тестировщик', hashPassword('123')]);
  }

  if ((await count('software')) === 0) {
    await run('INSERT INTO software (id, name, status) VALUES (?, ?, ?)', [1, 'Магазин заказов', 'Активно']);
    await run('INSERT INTO software (id, name, status) VALUES (?, ?, ?)', [2, 'Личный кабинет', 'Активно']);
    await run('INSERT INTO software (id, name, status) VALUES (?, ?, ?)', [3, 'Архив курса', 'Архив']);
  }

  const bugCols = (await all('PRAGMA table_info(bugs)')).map((c) => c.name);
  if (!bugCols.includes('software_id')) {
    await client.execute('ALTER TABLE bugs ADD COLUMN software_id INTEGER REFERENCES software(id)');
  }
  if (bugCols.includes('software')) {
    await client.execute('INSERT OR IGNORE INTO software (name) SELECT DISTINCT software FROM bugs');
    await client.execute('UPDATE bugs SET software_id = (SELECT id FROM software WHERE name = bugs.software) WHERE software_id IS NULL');
    await client.execute('ALTER TABLE bugs DROP COLUMN software');
  }

  if ((await count('bugs')) === 0) {
    const sql = `INSERT INTO bugs (id, title, priority, status, description, steps, assignee, software_id)
                 VALUES (?, ?, ?, ?, ?, ?, ?, 1)`;
    await run(sql, [18, 'Кнопка Подтвердить заказ не работает', 'Blocker', 'Новый', 'по нажатию ничего не происходит',
      JSON.stringify(['войти', 'положить товар', 'нажать Подтвердить заказ']), null]);
    await run(sql, [17, 'Пустая корзина', 'High', 'В работе', 'После добавления товара корзина остаётся пустой',
      JSON.stringify(['добавить товар', 'перейти в корзину']), 'Анна']);
    await run(sql, [12, 'Неверная сумма', 'Medium', 'На проверке', 'Итоговая сумма считается неправильно',
      JSON.stringify(['добавить несколько товаров', 'проверить сумму']), null]);
  }
}

module.exports = { init, get, all, run, verifyPassword, REMOTE };