import { useState } from 'react';
import { useAuth } from '../AuthContext.jsx';
import ErrorMessage from './ErrorMessage.jsx';

export default function AuthorsPanel({ authors, onCreate, onDelete }) {
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [born, setBorn] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onCreate({ name, born: born === '' ? undefined : Number(born) });
      setName('');
      setBorn('');
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id) {
    setBusyId(id);
    setError(null);
    try {
      await onDelete(id);
    } catch (err) {
      setError(err); // 403 ve 409 mesajları sunucudan gelir
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <h2>Authors</h2>
      <ul>
        {authors.map((a) => (
          <li key={a.id}>
            {a.name}{a.born ? ` (b. ${a.born})` : ''}
            {user.role === 'admin' && (
              <button onClick={() => handleDelete(a.id)} disabled={busyId === a.id}>Delete</button>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={handleSubmit}>
        <input placeholder="Author name" value={name} onChange={(e) => setName(e.target.value)} />
        <input type="number" placeholder="Born (optional)" value={born} onChange={(e) => setBorn(e.target.value)} />
        <button type="submit" disabled={submitting}>{submitting ? 'Adding…' : 'Add author'}</button>
      </form>
      <ErrorMessage error={error} />
    </section>
  );
}