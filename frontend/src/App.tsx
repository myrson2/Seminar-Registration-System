import { BrowserRouter, Routes, Route } from 'react-router';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import LandingPage from './routes/LandingPage';
import LoginPage from './routes/LoginPage';
import DashboardPage from './routes/DashboardPage';
import PlaceholderPage from './routes/PlaceholderPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/events/new"
            element={
              <ProtectedRoute>
                <PlaceholderPage title="Create Event" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/events"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route path="/e/:slug" element={<PlaceholderPage title="Public Event" />} />
          <Route path="*" element={<PlaceholderPage title="Not Found" />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
