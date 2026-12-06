export default function BookList({ books, busyId, onToggleRead, onRate, onEdit, onDelete }) {
  if (books.length === 0) return <p>No books found.</p>;
  return (
    <ul>
      {books.map((book) => (
        <li key={book.id}>
          <strong>{book.title}</strong> by {book.author.name} ({book.year}) – {book.genre}
          {book.tags.length > 0 && <span> [{book.tags.join(', ')}]</span>}
          <label>
            <input
              type="checkbox"
              checked={book.read}
              disabled={busyId === book.id}
              onChange={() => onToggleRead(book)}
            /> read
          </label>
          <select
            value={book.rating ?? ''}
            disabled={!book.read || busyId === book.id}
            onChange={(e) => onRate(book, e.target.value)}
          >
            <option value="">No rating</option>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <button onClick={() => onEdit(book)} disabled={busyId === book.id}>Edit</button>
          
          <button onClick={() => onDelete(book)} disabled={busyId === book.id}>Delete</button>
        </li>
      ))}
    </ul>
  );
}
