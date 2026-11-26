import { BrowserRouter, Routes, Route } from 'react-router';
import LandingPage from './routes/LandingPage';
import PlaceholderPage from './routes/PlaceholderPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/events/new" element={<PlaceholderPage title="Create Event" />} />
        <Route path="/events" element={<PlaceholderPage title="View Events" />} />
        <Route path="/e/:slug" element={<PlaceholderPage title="Public Event" />} />
        <Route path="*" element={<PlaceholderPage title="Not Found" />} />
      </Routes>
    </BrowserRouter>
  );
}
