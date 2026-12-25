const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { init, get, all, run, verifyPassword, REMOTE } = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

const int = (v) => (Number.isInteger(Number(v)) && v !== '' && v !== null && v !== undefined ? Number(v) : null);

async function getUser(req) {
  const id = int(req.get('X-User-Id'));
  return id === null ? undefined : get('SELECT id, name, role FROM users WHERE id = ?', [id]);
}

const BUG_SELECT = 'SELECT b.*, s.name AS software FROM bugs b JOIN software s ON s.id = b.software_id';
const getBug = (id) => get(`${BUG_SELECT} WHERE b.id = ?`, [id]);
const softwareExists = async (id) => int(id) !== null && Boolean(await get('SELECT 1 AS x FROM software WHERE id = ?', [int(id)]));

function toBug(row) {
  const { created_at, ...bug } = row;
  bug.steps = JSON.parse(bug.steps);
  if (bug.assignee === null) delete bug.assignee;
  return bug;
}

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.post('/api/login', async (req, res) => {
  const { name, password, role } = req.body;
  const user = await get('SELECT * FROM users WHERE name = ? AND role = ?', [String(name ?? ''), String(role ?? '')]);
  if (user && typeof password === 'string' && verifyPassword(password, user.password_hash)) {
    res.json({ id: user.id, name: user.name, role: user.role });
  } else {
    res.status(401).json({ error: 'Неверное имя, пароль или роль' });
  }
});

app.get('/api/software', async (req, res) => {
  res.json(await all('SELECT * FROM software ORDER BY id'));
});

app.post('/api/software', async (req, res) => {
  if (!(await getUser(req))) return res.status(401).json({ error: 'Требуется вход' });
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  if (!name) return res.status(400).json({ error: 'Нужно название ПО' });
  const taken = (await all('SELECT name FROM software')).some((s) => s.name.toLowerCase() === name.toLowerCase());
  if (taken) return res.status(409).json({ error: 'ПО с таким названием уже есть' });
  const info = await run('INSERT INTO software (name) VALUES (?)', [name]);
  res.status(201).json(await get('SELECT * FROM software WHERE id = ?', [info.lastInsertRowid]));
});

app.get('/api/bugs', async (req, res) => {
  res.json((await all(`${BUG_SELECT} ORDER BY b.id DESC`)).map(toBug));
});

app.get('/api/bugs/:id', async (req, res) => {
  const row = await getBug(int(req.params.id));
  if (row) res.json(toBug(row));
  else res.status(404).json({ error: 'Баг не найден' });
});

app.post('/api/bugs', async (req, res) => {
  const { priority, software_id } = req.body;
  const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
  const steps = Array.isArray(req.body.steps)
    ? req.body.steps.filter((s) => typeof s === 'string').map((s) => s.trim()).filter(Boolean)
    : [];
  if (!title || steps.length === 0) {
    return res.status(400).json({ error: 'Нужны заголовок и шаги' });
  }
  if (title.length > 200) {
    return res.status(400).json({ error: 'Заголовок не длиннее 200 символов' });
  }
  if (!(await softwareExists(software_id))) {
    return res.status(400).json({ error: 'Нужно выбрать существующее ПО' });
  }
  const info = await run(
    'INSERT INTO bugs (title, description, steps, priority, software_id) VALUES (?, ?, ?, ?, ?)',
    [title, description, JSON.stringify(steps), priority || 'Medium', int(software_id)]
  );
  res.status(201).json(toBug(await getBug(info.lastInsertRowid)));
});

// Перенести баг в другое ПО
app.patch('/api/bugs/:id', async (req, res) => {
  if (!(await getUser(req))) return res.status(401).json({ error: 'Требуется вход' });
  const bug = await getBug(int(req.params.id));
  if (!bug) return res.status(404).json({ error: 'Баг не найден' });
  if (!(await softwareExists(req.body.software_id))) {
    return res.status(400).json({ error: 'Нужно выбрать существующее ПО' });
  }
  await run('UPDATE bugs SET software_id = ? WHERE id = ?', [int(req.body.software_id), bug.id]);
  res.json(toBug(await getBug(bug.id)));
});

const TRANSITIONS = {
  take:   { from: 'Новый',       role: 'Разработчик', to: 'В работе',    assign: true },
  review: { from: 'В работе',    role: 'Разработчик', to: 'На проверке' },
  close:  { from: 'На проверке', role: 'Тестировщик', to: 'Закрыт' },
  reject: { from: 'На проверке', role: 'Тестировщик', to: 'В работе' },
};

app.post('/api/bugs/:id/transition', async (req, res) => {
  const user = await getUser(req);
  if (!user) return res.status(401).json({ error: 'Требуется вход' });

  const t = TRANSITIONS[req.body.action];
  if (!t) return res.status(400).json({ error: 'Неизвестное действие' });

  const bug = await getBug(int(req.params.id));
  if (!bug) return res.status(404).json({ error: 'Баг не найден' });

  if (user.role !== t.role) {
    return res.status(403).json({ error: `Это действие доступно роли: ${t.role}` });
  }
  if (bug.status !== t.from) {
    return res.status(409).json({ error: `Нельзя выполнить из статуса «${bug.status}»` });
  }

  if (t.assign) {
    await run('UPDATE bugs SET status = ?, assignee = ? WHERE id = ?', [t.to, user.name, bug.id]);
  } else {
    await run('UPDATE bugs SET status = ? WHERE id = ?', [t.to, bug.id]);
  }
  res.json(toBug(await getBug(bug.id)));
});


const DIST = path.join(__dirname, '..', 'dist');
if (fs.existsSync(DIST)) {
  app.use(express.static(DIST));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api/')) return res.sendFile(path.join(DIST, 'index.html'));
    next();
  });
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Ошибка сервера' });
});

const PORT = process.env.PORT || 3001;
init()
  .then(() => app.listen(PORT, () => console.log(`Сервер запущен на порту ${PORT} (БД: ${REMOTE ? 'Turso' : 'локальный файл'})`)))
  .catch((e) => { console.error('Не удалось инициализировать БД:', e); process.exit(1); });