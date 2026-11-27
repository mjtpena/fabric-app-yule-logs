import { Route, Routes } from 'react-router-dom';

import { AboutPage } from './pages/AboutPage';
import { AlmanacPage } from './pages/AlmanacPage';
import { HomePage } from './pages/HomePage';
import { KindlingPage } from './pages/KindlingPage';
import { MaulPage } from './pages/MaulPage';
import { RingsPage } from './pages/RingsPage';
import { WoodshedPage } from './pages/WoodshedPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/woodshed" element={<WoodshedPage />} />
      <Route path="/maul" element={<MaulPage />} />
      <Route path="/rings" element={<RingsPage />} />
      <Route path="/kindling" element={<KindlingPage />} />
      <Route path="/almanac" element={<AlmanacPage />} />
      <Route path="/about" element={<AboutPage />} />
    </Routes>
  );
}
