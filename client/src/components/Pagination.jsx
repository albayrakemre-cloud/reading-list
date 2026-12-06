import { PAGE_SIZE } from '../constants.js';

export default function Pagination({ page, total, onChange }) {
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (
    <nav>
      <button onClick={() => onChange(page - 1)} disabled={page <= 1}>Previous</button>
      <span> Page {page} of {lastPage} ({total} books) </span>
      <button onClick={() => onChange(page + 1)} disabled={page >= lastPage}>Next</button>
    </nav>
  );
}