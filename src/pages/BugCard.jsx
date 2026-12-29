import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';

const STATUS_COLORS = {
  'Новый': { background: '#e5e7eb', color: '#374151' },
  'В работе': { background: '#dbeafe', color: '#1d4ed8' },
  'На проверке': { background: '#fef3c7', color: '#92400e' },
  'Закрыт': { background: '#dcfce7', color: '#166534' },
};

const ACTIONS = [
  { action: 'take', label: 'Взять в работу', role: 'Разработчик', from: 'Новый', color: '#2563eb' },
  { action: 'review', label: 'Отправить на проверку', role: 'Разработчик', from: 'В работе', color: '#2563eb' },
  { action: 'close', label: 'Закрыть баг', role: 'Тестировщик', from: 'На проверке', color: '#16a34a' },
  { action: 'reject', label: 'Вернуть в работу', role: 'Тестировщик', from: 'На проверке', color: '#dc2626' },
];

function BugCard({ bugs, software, user, onBugUpdated }) {
  const { id } = useParams();
  const bug = bugs.find(b => b.id === Number(id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!bug) return <div>Баг не найден</div>;

  const available = ACTIONS.filter(a => a.role === user.role && a.from === bug.status);

  const changeSoftware = async (softwareId) => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/bugs/${bug.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-User-Id': String(user.id) },
        body: JSON.stringify({ software_id: Number(softwareId) }),
      });
      const data = await res.json();
      if (res.ok) onBugUpdated(data);
      else setError(data.error || 'Ошибка');
    } catch {
      setError('Нет соединения с сервером');
    } finally {
      setBusy(false);
    }
  };

  const doAction = async (action) => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/bugs/${bug.id}/transition`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-User-Id': String(user.id) },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (res.ok) onBugUpdated(data);
      else setError(data.error || 'Ошибка');
    } catch {
      setError('Нет соединения с сервером');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Link to={`/software/${bug.software_id}`} style={{ display: 'inline-block', padding: '8px 14px', margin: '-8px -14px', color: '#2563eb' }}>← Назад к списку багов</Link>

      <h1 style={{ marginTop: '10px', fontSize: '32px', lineHeight: 1.25, letterSpacing: 'normal', overflowWrap: 'anywhere' }}>#{bug.id} {bug.title}</h1>
      <span style={{ ...STATUS_COLORS[bug.status], padding: '4px 10px', borderRadius: '12px', fontSize: '14px' }}>
        {bug.status}
      </span>

      <div style={{ display: 'flex', gap: '20px', marginTop: '20px' }}>
        <div style={{ flex: 1, border: '1px solid #ddd', borderRadius: '8px', padding: '16px' }}>
          <p>
            <strong>ПО:</strong>{' '}
            <select value={bug.software_id} disabled={busy} onChange={e => changeSoftware(e.target.value)} style={{ padding: '4px' }}>
              {software.map(sw => (
                <option key={sw.id} value={sw.id}>{sw.name}</option>
              ))}
            </select>
          </p>
          <p><strong>Приоритет:</strong> {bug.priority}</p>
          <p><strong>Исполнитель:</strong> {bug.assignee || 'Не назначен'}</p>
          <p><strong>Срок:</strong> Не указан</p>

          {available.map(a => (
            <button
              key={a.action}
              disabled={busy}
              onClick={() => doAction(a.action)}
              style={{ marginTop: '10px', background: a.color, color: 'white', padding: '10px 16px', border: 'none', borderRadius: '6px', width: '100%', cursor: busy ? 'wait' : 'pointer', opacity: busy ? 0.6 : 1 }}
            >
              {a.label}
            </button>
          ))}
          {available.length === 0 && (
            <p style={{ marginTop: '15px', fontSize: '13px', color: '#666' }}>
              Для роли «{user.role}» на этом статусе действий нет
            </p>
          )}
          {error && <p style={{ color: '#dc2626', fontSize: '14px' }}>{error}</p>}
        </div>

        <div style={{ flex: 1, border: '1px solid #ddd', borderRadius: '8px', padding: '16px' }}>
          <p><strong>Описание:</strong><br />{bug.description}</p>
          <p><strong>Шаги воспроизведения:</strong></p>
          <ol>
            {bug.steps?.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

export default BugCard;