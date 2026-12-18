const express = require('express');
const cors = require('cors');
const { db, verifyPassword } = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

function getUser(req) {
  return db.prepare('SELECT id, name, role FROM users WHERE id = ?').get(Number(req.get('X-User-Id')));
}

const BUG_SELECT = 'SELECT b.*, s.name AS software FROM bugs b JOIN software s ON s.id = b.software_id';
const getBug = (id) => db.prepare(`${BUG_SELECT} WHERE b.id = ?`).get(id);

function toBug(row) {
  const { created_at, ...bug } = row;
  bug.steps = JSON.parse(bug.steps);
  if (bug.assignee === null) delete bug.assignee;
  return bug;
}

app.post('/api/login', (req, res) => {
  const { name, password, role } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE name = ? AND role = ?').get(name, role);
  if (user && typeof password === 'string' && verifyPassword(password, user.password_hash)) {
    res.json({ id: user.id, name: user.name, role: user.role });
  } else {
    res.status(401).json({ error: 'Неверное имя, пароль или роль' });
  }
});

app.get('/api/software', (req, res) => {
  res.json(db.prepare('SELECT * FROM software ORDER BY id').all());
});

app.post('/api/software', (req, res) => {
  if (!getUser(req)) return res.status(401).json({ error: 'Требуется вход' });
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  if (!name) return res.status(400).json({ error: 'Нужно название ПО' });
  const taken = db.prepare('SELECT name FROM software').all()
    .some((s) => s.name.toLowerCase() === name.toLowerCase());
  if (taken) {
    return res.status(409).json({ error: 'ПО с таким названием уже есть' });
  }
  const info = db.prepare('INSERT INTO software (name) VALUES (?)').run(name);
  res.status(201).json(db.prepare('SELECT * FROM software WHERE id = ?').get(info.lastInsertRowid));
});

app.get('/api/bugs', (req, res) => {
  res.json(db.prepare(`${BUG_SELECT} ORDER BY b.id DESC`).all().map(toBug));
});

app.get('/api/bugs/:id', (req, res) => {
  const row = getBug(Number(req.params.id));
  if (row) res.json(toBug(row));
  else res.status(404).json({ error: 'Баг не найден' });
});

app.post('/api/bugs', (req, res) => {
  const { title, description, steps, priority, software_id } = req.body;
  if (!title || !Array.isArray(steps) || steps.length === 0) {
    return res.status(400).json({ error: 'Нужны заголовок и шаги' });
  }
  if (!db.prepare('SELECT 1 FROM software WHERE id = ?').get(Number(software_id))) {
    return res.status(400).json({ error: 'Нужно выбрать существующее ПО' });
  }
  const info = db.prepare(
    'INSERT INTO bugs (title, description, steps, priority, software_id) VALUES (?, ?, ?, ?, ?)'
  ).run(title, description || '', JSON.stringify(steps), priority || 'Medium', Number(software_id));
  res.status(201).json(toBug(getBug(info.lastInsertRowid)));
});

app.patch('/api/bugs/:id', (req, res) => {
  if (!getUser(req)) return res.status(401).json({ error: 'Требуется вход' });
  const bug = getBug(Number(req.params.id));
  if (!bug) return res.status(404).json({ error: 'Баг не найден' });
  if (!db.prepare('SELECT 1 FROM software WHERE id = ?').get(Number(req.body.software_id))) {
    return res.status(400).json({ error: 'Нужно выбрать существующее ПО' });
  }
  db.prepare('UPDATE bugs SET software_id = ? WHERE id = ?').run(Number(req.body.software_id), bug.id);
  res.json(toBug(getBug(bug.id)));
});

const TRANSITIONS = {
  take:   { from: 'Новый',       role: 'Разработчик', to: 'В работе',    assign: true },
  review: { from: 'В работе',    role: 'Разработчик', to: 'На проверке' },
  close:  { from: 'На проверке', role: 'Тестировщик', to: 'Закрыт' },
  reject: { from: 'На проверке', role: 'Тестировщик', to: 'В работе' },
};

app.post('/api/bugs/:id/transition', (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: 'Требуется вход' });

  const t = TRANSITIONS[req.body.action];
  if (!t) return res.status(400).json({ error: 'Неизвестное действие' });

  const bug = getBug(Number(req.params.id));
  if (!bug) return res.status(404).json({ error: 'Баг не найден' });

  if (user.role !== t.role) {
    return res.status(403).json({ error: `Это действие доступно роли: ${t.role}` });
  }
  if (bug.status !== t.from) {
    return res.status(409).json({ error: `Нельзя выполнить из статуса «${bug.status}»` });
  }

  if (t.assign) {
    db.prepare('UPDATE bugs SET status = ?, assignee = ? WHERE id = ?').run(t.to, user.name, bug.id);
  } else {
    db.prepare('UPDATE bugs SET status = ? WHERE id = ?').run(t.to, bug.id);
  }
  res.json(toBug(getBug(bug.id)));
});

app.listen(3001, () => {
  console.log('Backend запущен на http://localhost:3001');
});