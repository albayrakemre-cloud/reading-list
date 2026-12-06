export default function ErrorMessage({ error }) {
  if (!error) return null;
  return (
    <div role="alert">
      <p>{error.message}</p>
      
      {error.details?.length > 0 && (
        <ul>
          {error.details.map((d) => <li key={d}>{d}</li>)}
        </ul>
      )}
    </div>
  );
}
