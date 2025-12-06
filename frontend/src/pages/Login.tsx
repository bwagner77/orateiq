import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-300 py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md">
        {/* Auth Panel */}
        <div className="bg-white shadow rounded p-6">
          {/* OrateIQ Branding moved inside panel; reuse NavBar icon */}
          <div className="flex flex-col items-center mb-4" aria-label="Product branding">
            <div className="flex items-center gap-3 mb-1">
              <img src="/logo.svg" alt="OrateIQ Logo" className="w-8 h-8" />
              <h1 className="text-3xl font-bold text-gray-900">OrateIQ</h1>
            </div>
            <p className="text-sm text-gray-600">AI-Powered Speech Training</p>
          </div>

          <h2 className="text-xl font-semibold mb-4">Sign in</h2>
          {error && <div className="mb-3 text-sm text-red-600">{error}</div>}
          <form onSubmit={onSubmit} className="space-y-3">
            <div>
              <label className="block text-sm mb-1">Email</label>
              <input 
                className="w-full border rounded px-3 py-2" 
                type="email" 
                value={email} 
                onChange={(e) => setEmail(e.target.value)} 
                required 
              />
            </div>
            <div>
              <label className="block text-sm mb-1">Password</label>
              <input 
                className="w-full border rounded px-3 py-2" 
                type="password" 
                value={password} 
                onChange={(e) => setPassword(e.target.value)} 
                required 
              />
            </div>
            <button 
              disabled={loading} 
              className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded px-3 py-2 disabled:opacity-50"
            >
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          <div className="mt-4 text-sm text-center">
            No account? <Link className="text-blue-600 hover:underline" to="/register">Create one</Link>
          </div>
        </div>
      </div>
    </div>
  );
}