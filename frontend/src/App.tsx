import { BrowserRouter, Routes, Route } from 'react-router';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import LandingPage from './routes/LandingPage';
import LoginPage from './routes/LoginPage';
import DashboardPage from './routes/DashboardPage';
import CreateEventPage from './routes/CreateEventPage';
import EventAttendeesPage from './routes/EventAttendeesPage';
import CheckInPage from './routes/CheckInPage';
import PublicEventPage from './routes/PublicEventPage';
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
                <CreateEventPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/events/:eventId/attendees"
            element={
              <ProtectedRoute>
                <EventAttendeesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/events/:eventId/check-in"
            element={
              <ProtectedRoute>
                <CheckInPage />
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
          <Route path="/e/:slug" element={<PublicEventPage />} />
          <Route path="*" element={<PlaceholderPage title="Not Found" />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
