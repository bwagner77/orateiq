import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function ProtectedRoute({ children }: { children: React.ReactElement }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <div className="p-6 text-gray-600">Loading...</div>;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}
