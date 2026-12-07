import { useAuth } from '../AuthContext.jsx';

export default function UserBar() {
  const { user, logout } = useAuth();
  return (
    <header>
      <span>Signed in as {user.email} ({user.role})</span>
      <button type="button" onClick={logout}>Log out</button>
    </header>
  );
}