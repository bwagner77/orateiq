import { Routes, Route, Navigate } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import SpeechDetail from './pages/SpeechDetail';

// TODO: Replace with AuthContext in Phase 8
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/speeches/:id" element={<SpeechDetail />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
