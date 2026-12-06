export default function StatsPanel({ stats }) {
  if (!stats) return null;
  return (
    <section>
      <h2>Statistics</h2>
      <p>Total: {stats.total} · Read: {stats.read} · Unread: {stats.unread}</p>
      <p>Average rating: {stats.averageRating ?? '–'}</p>
      <ul>
        {Object.entries(stats.byGenre).map(([genre, count]) => (
          <li key={genre}>{genre}: {count}</li>
        ))}
      </ul>
    </section>
  );
}