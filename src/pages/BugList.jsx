import { Link, useParams } from 'react-router-dom';

function BugList({ software, bugs }) {
  const { id } = useParams();
  const sw = software.find(s => s.id === Number(id));

  if (!sw) return <div>ПО не найдено</div>;

  const swBugs = bugs.filter(b => b.software_id === sw.id);

  return (
    <div>
      <Link to="/" style={{ color: '#2563eb' }}>← Все ПО</Link>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>{sw.name}</h1>
        <Link to={`/bugs/new?software=${sw.id}`}>
          <button style={{ background: '#2563eb', color: 'white', padding: '8px 16px', border: 'none', borderRadius: '6px' }}>
            + Новый баг
          </button>
        </Link>
      </div>

      <div style={{ margin: '15px 0' }}>
        <span style={{ marginRight: '20px', fontWeight: 'bold', borderBottom: '2px solid #2563eb' }}>Баги</span>
        <span style={{ color: '#666' }}>План</span>
      </div>

      <div style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
        <div style={{ border: '1px solid #ddd', padding: '6px 12px', borderRadius: '6px' }}>Статус</div>
        <div style={{ border: '1px solid #ddd', padding: '6px 12px', borderRadius: '6px' }}>Приоритет</div>
        <div style={{ border: '1px solid #ddd', padding: '6px 12px', borderRadius: '6px' }}>Ответственный</div>
      </div>

      <div style={{ border: '1px solid #ddd', borderRadius: '8px', overflow: 'hidden' }}>
        {swBugs.length === 0 && (
          <div style={{ padding: '12px', color: '#666' }}>В этом ПО пока нет багов</div>
        )}
        {swBugs.map((bug) => (
          <Link
            key={bug.id}
            to={`/bugs/${bug.id}`}
            style={{ display: 'block', padding: '12px', borderBottom: '1px solid #eee', textDecoration: 'none', color: 'inherit' }}
          >
            #{bug.id} {bug.title} — {bug.priority} — {bug.status}
            {bug.assignee ? ` — ${bug.assignee}` : ''}
          </Link>
        ))}
      </div>
    </div>
  );
}

export default BugList;