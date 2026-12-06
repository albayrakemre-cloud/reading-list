import { useState } from 'react';
import { GENRES } from '../constants.js';
import ErrorMessage from './ErrorMessage.jsx';

const emptyForm = { title: '', author: '', year: '', genre: 'other', read: false, rating: '', tags: '' };

function toForm(book) {
  if (!book) return emptyForm;
  return {
    title: book.title,
    author: book.author.id,
    year: book.year,
    genre: book.genre,
    read: book.read,
    rating: book.rating ?? '',
    tags: book.tags.join(', '),
  };
}

export default function BookForm({ authors, book = null, onSave, onCancel }) {
  const [form, setForm] = useState(() => toForm(book));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  function handleChange(e) {
    const { name, type, value, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const payload = {
      title: form.title,
      author: form.author,
      year: form.year === '' ? undefined : Number(form.year),
      genre: form.genre,
      read: form.read,
      rating: form.read && form.rating !== '' ? Number(form.rating) : null,
      tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
    };
    try {
      await onSave(payload);          // sunucu onaylayınca buraya gelir
      if (!book) setForm(emptyForm);  // ekleme formunu temizle
    } catch (err) {
      setError(err);                  // sunucu mesajı + details
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h3>{book ? 'Edit book' : 'Add book'}</h3>
      <input name="title" placeholder="Title" value={form.title} onChange={handleChange} />
      <select name="author" value={form.author} onChange={handleChange}>
        <option value="">Select author</option>
        {authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
      <input name="year" type="number" placeholder="Year" value={form.year} onChange={handleChange} />
      <select name="genre" value={form.genre} onChange={handleChange}>
        {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
      </select>
      <label>
        <input name="read" type="checkbox" checked={form.read} onChange={handleChange} /> Read
      </label>
      <select name="rating" value={form.rating} onChange={handleChange} disabled={!form.read}>
        <option value="">No rating</option>
        {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
      <input name="tags" placeholder="Tags (comma separated)" value={form.tags} onChange={handleChange} />
      <button type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Save'}</button>
      {onCancel && <button type="button" onClick={onCancel} disabled={submitting}>Cancel</button>}
      <ErrorMessage error={error} />
    </form>
  );
}