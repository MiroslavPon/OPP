import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import SoftwareList from './pages/SoftwareList';
import BugList from './pages/BugList';
import BugCard from './pages/BugCard';
import Login from './pages/Login';
import NewBug from './pages/NewBug';

const STORAGE_KEY = 'bugtracker-user';

function loadUser() {
  try {
    const u = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return u && u.id && u.name && u.role ? u : null;
  } catch {
    return null;
  }
}

function App() {
  const [bugs, setBugs] = useState([]);
  const [software, setSoftware] = useState([]);
  const [user, setUserState] = useState(loadUser);

  const setUser = (u) => {
    setUserState(u);
    try {
      if (u) localStorage.setItem(STORAGE_KEY, JSON.stringify(u));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
    }
  };

  useEffect(() => {
    if (user) {
      Promise.all([
        fetch('/api/bugs').then(res => res.json()),
        fetch('/api/software').then(res => res.json()),
      ])
        .then(([bugsData, softwareData]) => {
          setBugs(bugsData);
          setSoftware(softwareData);
        })
        .catch(err => console.error('Ошибка загрузки данных', err));
    }
  }, [user]);

  if (!user) {
    return <Login onLogin={setUser} />;
  }

  return (
    <BrowserRouter>
      <div style={{ padding: '20px', fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
          <nav>
            <Link to="/">Список ПО</Link>
          </nav>
          <div>
            {user.name} ({user.role})
            <button onClick={() => setUser(null)} style={{ marginLeft: '10px' }}>Выйти</button>
          </div>
        </div>

        <Routes>
          <Route
            path="/"
            element={
              <SoftwareList
                software={software}
                bugs={bugs}
                user={user}
                onSoftwareCreated={(sw) => setSoftware(prev => [...prev, sw])}
              />
            }
          />
          <Route path="/software/:id" element={<BugList software={software} bugs={bugs} />} />
          <Route
            path="/bugs/new"
            element={
              <NewBug
                software={software}
                onBugCreated={(bug) => setBugs(prev => [bug, ...prev])}
              />
            }
          />
          <Route
            path="/bugs/:id"
            element={
              <BugCard
                bugs={bugs}
                software={software}
                user={user}
                onBugUpdated={(bug) => setBugs(prev => prev.map(b => b.id === bug.id ? bug : b))}
              />
            }
          />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;