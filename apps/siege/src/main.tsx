import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import './styles.css';
import { Shell } from '~/Shell';
import Login from '~/pages/Login';
import { DEMO, useAuth } from '~/api';
import Dashboard from '~/pages/Dashboard';
import Validation from '~/pages/Validation';
import Carte from '~/pages/Carte';
import Fiches from '~/pages/Fiches';
import Villages from '~/pages/Villages';
import Contenus from '~/pages/Contenus';

function App() {
  const token = useAuth((s) => s.token);
  if (!DEMO && !token) return <Login />;
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Dashboard />} />
          <Route path="validation" element={<Validation />} />
          <Route path="carte" element={<Carte />} />
          <Route path="fiches" element={<Fiches />} />
          <Route path="villages" element={<Villages />} />
          <Route path="contenus" element={<Contenus />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
