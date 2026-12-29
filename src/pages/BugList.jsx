import { Link, useParams, useSearchParams } from 'react-router-dom';

const STATUSES = ['Новый', 'В работе', 'На проверке', 'Закрыт'];
const PRIORITY_ORDER = { Blocker: 0, High: 1, Medium: 2, Low: 3 };
const PRIORITY_COLORS = {
  Blocker: { background: '#fee2e2', color: '#991b1b' },
  High: { background: '#ffedd5', color: '#9a3412' },
  Medium: { background: '#dbeafe', color: '#1d4ed8' },
  Low: { background: '#e5e7eb', color: '#374151' },
};

const tabStyle = (active) => ({
  marginRight: '20px',
  padding: '0 0 4px',
  background: 'none',
  border: 'none',
  borderBottom: active ? '2px solid #2563eb' : '2px solid transparent',
  fontWeight: active ? 'bold' : 'normal',
  color: active ? 'inherit' : '#666',
  fontSize: 'inherit',
  cursor: 'pointer',
});

const NO_ASSIGNEE = '__none__';
const selectStyle = { border: '1px solid #ddd', padding: '6px 12px', borderRadius: '6px', background: 'transparent', color: 'inherit', fontSize: 'inherit' };

const byPriority = (a, b) => (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9) || a.id - b.id;

function BugList({ software, bugs }) {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') === 'plan' ? 'plan' : 'bugs';
  const fStatus = searchParams.get('status') || '';
  const fPriority = searchParams.get('priority') || '';
  const fAssignee = searchParams.get('assignee') || '';
  const setFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  };
  const sw = software.find(s => s.id === Number(id));

  if (!sw) return <div>ПО не найдено</div>;

  const swBugs = bugs.filter(b => b.software_id === sw.id);
  const assignees = [...new Set(swBugs.map(b => b.assignee).filter(Boolean))].sort();
  const filtered = swBugs.filter(b =>
    (!fStatus || b.status === fStatus) &&
    (!fPriority || b.priority === fPriority) &&
    (!fAssignee || (fAssignee === NO_ASSIGNEE ? !b.assignee : b.assignee === fAssignee))
  );
  const filtersActive = Boolean(fStatus || fPriority || fAssignee);
  const openTab = (name) => setSearchParams(name === 'plan' ? { tab: 'plan' } : {});

  return (
    <div>
      <Link to="/" style={{ display: 'inline-block', padding: '8px 14px', margin: '-8px -14px', color: '#2563eb' }}>← Все ПО</Link>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ overflowWrap: 'anywhere' }}>{sw.name}</h1>
        <Link to={`/bugs/new?software=${sw.id}`}>
          <button style={{ background: '#2563eb', color: 'white', padding: '8px 16px', border: 'none', borderRadius: '6px' }}>
            + Новый баг
          </button>
        </Link>
      </div>

      <div style={{ margin: '15px 0' }}>
        <button style={tabStyle(tab === 'bugs')} onClick={() => openTab('bugs')}>Баги</button>
        <button style={tabStyle(tab === 'plan')} onClick={() => openTab('plan')}>План</button>
      </div>

      {tab === 'bugs' ? (
        <>
          <div style={{ display: 'flex', gap: '10px', marginBottom: '15px', flexWrap: 'wrap', alignItems: 'center' }}>
            <select aria-label="Статус" value={fStatus} onChange={e => setFilter('status', e.target.value)} style={selectStyle}>
              <option value="">Статус: все</option>
              {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select aria-label="Приоритет" value={fPriority} onChange={e => setFilter('priority', e.target.value)} style={selectStyle}>
              <option value="">Приоритет: все</option>
              {Object.keys(PRIORITY_ORDER).map(p => <option key={p} value={p}>{p}</option>)}
            </select>
            <select aria-label="Ответственный" value={fAssignee} onChange={e => setFilter('assignee', e.target.value)} style={selectStyle}>
              <option value="">Ответственный: все</option>
              <option value={NO_ASSIGNEE}>Не назначен</option>
              {assignees.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
            {filtersActive && (
              <button onClick={() => setSearchParams({})} style={{ ...selectStyle, cursor: 'pointer', color: '#2563eb' }}>Сбросить</button>
            )}
            <span style={{ color: '#666', fontSize: '14px' }}>Показано {filtered.length} из {swBugs.length}</span>
          </div>

          <div style={{ border: '1px solid #ddd', borderRadius: '8px', overflow: 'hidden' }}>
            {swBugs.length === 0 && (
              <div style={{ padding: '12px', color: '#666' }}>В этом ПО пока нет багов</div>
            )}
            {swBugs.length > 0 && filtered.length === 0 && (
              <div style={{ padding: '12px', color: '#666' }}>Нет багов, подходящих под фильтры</div>
            )}
            {filtered.map((bug) => (
              <Link
                key={bug.id}
                to={`/bugs/${bug.id}`}
                style={{ display: 'block', padding: '12px', borderBottom: '1px solid #eee', textDecoration: 'none', color: 'inherit', overflowWrap: 'anywhere' }}
              >
                #{bug.id} {bug.title} — {bug.priority} — {bug.status}
                {bug.assignee ? ` — ${bug.assignee}` : ''}
              </Link>
            ))}
          </div>
        </>
      ) : (
        <>
          <p style={{ color: '#666', fontSize: '14px', marginTop: 0 }}>
            План работ по ПО: баги по стадиям, внутри стадии — по приоритету.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '12px', alignItems: 'start' }}>
            {STATUSES.map((status) => {
              const items = swBugs.filter(b => b.status === status).sort(byPriority);
              return (
                <div key={status} style={{ border: '1px solid #ddd', borderRadius: '8px', padding: '10px', minHeight: '80px' }}>
                  <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>
                    {status} <span style={{ color: '#666', fontWeight: 'normal' }}>({items.length})</span>
                  </div>
                  {items.length === 0 && <div style={{ color: '#999', fontSize: '13px' }}>Пусто</div>}
                  {items.map((bug) => (
                    <Link
                      key={bug.id}
                      to={`/bugs/${bug.id}`}
                      style={{ display: 'block', border: '1px solid #eee', borderRadius: '6px', padding: '8px', marginBottom: '8px', textDecoration: 'none', color: 'inherit', fontSize: '14px', overflowWrap: 'anywhere' }}
                    >
                      <div>#{bug.id} {bug.title}</div>
                      <div style={{ marginTop: '6px', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ ...PRIORITY_COLORS[bug.priority], padding: '2px 8px', borderRadius: '10px', fontSize: '12px' }}>{bug.priority}</span>
                        <span style={{ color: '#666', fontSize: '12px' }}>{bug.assignee || 'Не назначен'}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export default BugList;