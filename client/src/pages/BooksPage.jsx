import { useEffect, useState } from 'react';
import { PAGE_SIZE } from '../constants.js';
import { listBooks, createBook, replaceBook, patchBook, deleteBook, getStats } from '../api/books.js';
import { listAuthors, createAuthor, deleteAuthor } from '../api/authors.js';
import Filters from '../components/Filters.jsx';
import BookForm from '../components/BookForm.jsx';
import BookList from '../components/BookList.jsx';
import Pagination from '../components/Pagination.jsx';
import StatsPanel from '../components/StatsPanel.jsx';
import AuthorsPanel from '../components/AuthorsPanel.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import UserBar from '../components/UserBar.jsx';

const initialFilters = { q: '', genre: '', read: '', author: '', tag: '', sort: 'createdAt', order: 'asc', page: 1 };

export default function BooksPage() {
  const [filters, setFilters] = useState(initialFilters);
  const [books, setBooks] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState(null);
  const [authors, setAuthors] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    listBooks({ ...filters, limit: PAGE_SIZE }, controller.signal)
      .then(({ books, total }) => {
        const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
        if (filters.page > lastPage) {
          setFilters((f) => ({ ...f, page: lastPage }));
          return;
        }
        setBooks(books);
        setTotal(total);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err);
        setLoading(false);
      });
    return () => controller.abort();
  }, [filters, refreshKey]);

  useEffect(() => {
    const controller = new AbortController();
    getStats(controller.signal)
      .then(setStats)
      .catch((err) => { if (err.name !== 'AbortError') setError(err); });
    return () => controller.abort();
  }, [refreshKey]);

  useEffect(() => {
    const controller = new AbortController();
    listAuthors(controller.signal)
      .then(setAuthors)
      .catch((err) => { if (err.name !== 'AbortError') setError(err); });
    return () => controller.abort();
  }, []);

  function handleFilterChange(name, value) {
    setFilters((f) => ({ ...f, [name]: value, page: 1 }));
  }
  const refresh = () => setRefreshKey((k) => k + 1);

  async function handleCreate(payload) {
    await createBook(payload);
    refresh();
  }

  async function handleUpdate(payload) {
    await replaceBook(editing.id, payload);
    setEditing(null);
    refresh();
  }

  async function runRowAction(id, action) {
    setActionError(null);
    setBusyId(id);
    try {
      await action();
      refresh();
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyId(null);
    }
  }

  const handleToggleRead = (book) =>
    runRowAction(book.id, () =>
      patchBook(book.id, book.read ? { read: false, rating: null } : { read: true })
    );
  const handleRate = (book, value) =>
    runRowAction(book.id, () => patchBook(book.id, { rating: value === '' ? null : Number(value) }));
  const handleDelete = (book) => runRowAction(book.id, () => deleteBook(book.id));

  async function handleCreateAuthor(payload) {
    const created = await createAuthor(payload);
    setAuthors((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
  }

  async function handleDeleteAuthor(id) {
    await deleteAuthor(id);
    setAuthors((prev) => prev.filter((a) => a.id !== id));
    if (filters.author === id) setFilters((f) => ({ ...f, author: '', page: 1 }));
  }

  return (
    <main>
      <UserBar />
      <h1>Reading List</h1>
      <StatsPanel stats={stats} />
      <h1>Reading List</h1>
      <StatsPanel stats={stats} />
      <Filters filters={filters} authors={authors} onChange={handleFilterChange} />
      <ErrorMessage error={actionError} />
      {loading && <p>Loading…</p>}
      {error && <ErrorMessage error={error} />}
      {!loading && !error && (
        <BookList
          books={books}
          busyId={busyId}
          onToggleRead={handleToggleRead}
          onRate={handleRate}
          onEdit={setEditing}
          onDelete={handleDelete}
        />
      )}
      <Pagination
        page={filters.page}
        total={total}
        onChange={(page) => setFilters((f) => ({ ...f, page }))}
      />
      {editing ? (
        <BookForm key={editing.id} authors={authors} book={editing} onSave={handleUpdate} onCancel={() => setEditing(null)} />
      ) : (
        <BookForm authors={authors} onSave={handleCreate} />
      )}
      <AuthorsPanel authors={authors} onCreate={handleCreateAuthor} onDelete={handleDeleteAuthor} />
    </main>
  );
}
