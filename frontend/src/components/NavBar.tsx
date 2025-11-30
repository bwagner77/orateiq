import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function NavBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const initials = (user?.email || 'U')
    .split('@')[0]
    .split(/[\.\-_]/)
    .map((s) => s[0]?.toUpperCase())
    .join('')
    .slice(0, 2);

  return (
    <header className="border-b bg-slate-900 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center gap-2 group" aria-label="Go to Dashboard">
            <img src="/logo.svg" alt="OrateIQ Logo" className="w-8 h-8" />
            <span className="text-2xl font-bold">OrateIQ</span>
          </Link>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-2">
            <div className="w-9 h-9 rounded-full bg-slate-700 flex items-center justify-center font-semibold relative">
              {/* User icon */}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="w-5 h-5 text-white"
                aria-hidden="true"
              >
                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4z" />
                <path d="M4 20c0-3.3137 3.134-6 7-6h2c3.866 0 7 2.6863 7 6" />
              </svg>
              <span className="sr-only">User</span>
            </div>
            <span className="text-sm font-medium text-white">{user?.email}</span>
          </div>
          <button
            className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700"
            onClick={async () => {
              await logout();
              navigate('/login');
            }}
          >
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
