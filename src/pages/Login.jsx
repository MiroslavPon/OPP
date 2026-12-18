import { useState } from 'react';

function Login({ onLogin }) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Тестировщик');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('http://localhost:3001/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, password, role }),
      });

      if (res.ok) {
        const user = await res.json();
        onLogin(user);
      } else {
        alert('Неверное имя или пароль');
      }
    } catch (err) {
      alert('Ошибка соединения с сервером');
    }
  };

  return (
    <div style={{ maxWidth: '400px', margin: '100px auto', padding: '20px', border: '1px solid #ddd', borderRadius: '8px' }}>
      <h2>Вход в систему</h2>
      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: '15px' }}>
          <label>Имя</label><br />
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{ width: '100%', padding: '8px', marginTop: '5px' }}
            placeholder="Иван или Анна"
          />
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label>Пароль</label><br />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ width: '100%', padding: '8px', marginTop: '5px' }}
            placeholder="123"
          />
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label>Роль</label><br />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            style={{ width: '100%', padding: '8px', marginTop: '5px' }}
          >
            <option>Тестировщик</option>
            <option>Разработчик</option>
          </select>
        </div>

        <button type="submit" style={{ background: '#2563eb', color: 'white', padding: '10px 16px', border: 'none', borderRadius: '6px', width: '100%' }}>
          Войти
        </button>
      </form>
      <p style={{ fontSize: '13px', color: '#666', marginTop: '10px' }}>
        Тестовые пользователи: Иван / 123 или Анна / 123
      </p>
    </div>
  );
}

export default Login;