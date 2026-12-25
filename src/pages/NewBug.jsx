import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

function NewBug({ software, onBugCreated }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [steps, setSteps] = useState('');
  const [priority, setPriority] = useState('Medium');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [softwareId, setSoftwareId] = useState(searchParams.get('software') || '');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const stepsArray = steps.split('\n').map(s => s.trim()).filter(Boolean);
    const cleanTitle = title.trim();

    if (!softwareId) {
      alert('Выберите ПО');
      return;
    }
    if (!cleanTitle || stepsArray.length === 0) {
      alert('Нужны заголовок и хотя бы один шаг');
      return;
    }

    try {
      const res = await fetch('/api/bugs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: cleanTitle,
          description: description.trim(),
          steps: stepsArray,
          priority,
          software_id: Number(softwareId),
        }),
      });

      if (res.ok) {
        const newBug = await res.json();
        onBugCreated(newBug);
        navigate(`/software/${newBug.software_id}`);
      } else {
        alert('Ошибка при создании бага');
      }
    } catch (err) {
      alert('Нет соединения с сервером');
    }
  };

  return (
    <div style={{ maxWidth: '500px' }}>
      <h2>Новый баг</h2>
      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: '12px' }}>
          <label>ПО</label><br />
          <select value={softwareId} onChange={e => setSoftwareId(e.target.value)} style={{ padding: '8px', width: '100%' }}>
            <option value="">— выберите ПО —</option>
            {software.map(sw => (
              <option key={sw.id} value={sw.id}>{sw.name}</option>
            ))}
          </select>
        </div>

        <div style={{ marginBottom: '12px' }}>
          <label>Заголовок</label><br />
          <input value={title} maxLength={200} onChange={e => setTitle(e.target.value)} style={{ width: '100%', padding: '8px' }} />
        </div>

        <div style={{ marginBottom: '12px' }}>
          <label>Описание</label><br />
          <textarea value={description} onChange={e => setDescription(e.target.value)} style={{ width: '100%', padding: '8px', height: '60px' }} />
        </div>

        <div style={{ marginBottom: '12px' }}>
          <label>Шаги воспроизведения (каждый шаг с новой строки)</label><br />
          <textarea value={steps} onChange={e => setSteps(e.target.value)} style={{ width: '100%', padding: '8px', height: '80px' }} placeholder="войти&#10;нажать кнопку" />
        </div>

        <div style={{ marginBottom: '12px' }}>
          <label>Приоритет</label><br />
          <select value={priority} onChange={e => setPriority(e.target.value)} style={{ padding: '8px' }}>
            <option>Blocker</option>
            <option>High</option>
            <option>Medium</option>
            <option>Low</option>
          </select>
        </div>

        <button type="submit" style={{ background: '#2563eb', color: 'white', padding: '10px 16px', border: 'none', borderRadius: '6px' }}>
          Создать баг
        </button>
      </form>
    </div>
  );
}

export default NewBug;