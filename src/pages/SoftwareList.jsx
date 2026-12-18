import { useState } from 'react';
import { Link } from 'react-router-dom';

function openBugsLabel(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} открытый баг`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} открытых бага`;
  return `${n} открытых багов`;
}

function SoftwareList({ software, bugs, user, onSoftwareCreated }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('http://localhost:3001/api/software', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-User-Id': String(user.id) },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      if (res.ok) {
        onSoftwareCreated(data);
        setName('');
        setAdding(false);
      } else {
        setError(data.error || 'Ошибка');
      }
    } catch {
      setError('Нет соединения с сервером');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h1>ПО</h1>

      {adding ? (
        <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Название ПО"
            style={{ padding: '8px', width: '260px' }}
          />
          <button type="submit" disabled={busy || !name.trim()} style={{ background: '#2563eb', color: 'white', padding: '8px 16px', border: 'none', borderRadius: '6px' }}>
            Создать
          </button>
          <button type="button" onClick={() => { setAdding(false); setError(''); setName(''); }} style={{ padding: '8px 16px' }}>
            Отмена
          </button>
        </form>
      ) : (
        <button onClick={() => setAdding(true)} style={{ background: '#2563eb', color: 'white', padding: '8px 16px', border: 'none', borderRadius: '6px' }}>
          + Добавить ПО
        </button>
      )}
      {error && <p style={{ color: '#dc2626', fontSize: '14px' }}>{error}</p>}

      {software.map((sw) => {
        const open = bugs.filter(b => b.software_id === sw.id && b.status !== 'Закрыт').length;
        return (
          <Link
            key={sw.id}
            to={`/software/${sw.id}`}
            style={{ display: 'block', marginTop: '10px', border: '1px solid #ddd', padding: '12px', borderRadius: '8px', textDecoration: 'none', color: 'inherit' }}
          >
            <strong>{sw.name}</strong> — {sw.status} — {openBugsLabel(open)}
          </Link>
        );
      })}
    </div>
  );
}

export default SoftwareList;