import { BrowserRouter, Routes, Route } from 'react-router';
import Home from './routes/Home';
import PublicEventPlaceholder from './routes/PublicEventPlaceholder';
import NotFound from './routes/NotFound';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/e/:slug" element={<PublicEventPlaceholder />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
