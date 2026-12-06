import { GENRES } from '../constants.js';

export default function Filters({ filters, authors, onChange }) {
  const handle = (e) => onChange(e.target.name, e.target.value);
  return (
    <section>
      <input name="q" placeholder="Search title" value={filters.q} onChange={handle} />
      <select name="genre" value={filters.genre} onChange={handle}>
        <option value="">All genres</option>
        {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
      </select>
      <select name="read" value={filters.read} onChange={handle}>
        <option value="">Read and unread</option>
        
        <option value="true">Read</option>
        <option value="false">Unread</option>
      </select>
      <select name="author" value={filters.author} onChange={handle}>
        <option value="">All authors</option>
        {authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
      <input name="tag" placeholder="Tag" value={filters.tag} onChange={handle} />
      <select name="sort" value={filters.sort} onChange={handle}>
        <option value="createdAt">Date added</option>
        <option value="title">Title</option>
        <option value="year">Year</option>
        <option value="rating">Rating</option>
      </select>
      <select name="order" value={filters.order} onChange={handle}>
        <option value="asc">Ascending</option>
        <option value="desc">Descending</option>
      </select>
    </section>
  );
}
