import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './styles.css';
import { Shell } from '~/Shell';
import Login from '~/pages/Login';
import { DEMO, useAuth } from '~/api';
import Dashboard from '~/pages/Dashboard';
import Validation from '~/pages/Validation';
import Carte from '~/pages/Carte';
import Fiches from '~/pages/Fiches';
import Relais from '~/pages/Relais';
import Messages from '~/pages/Messages';
import Reseaux from '~/pages/Reseaux';
import Comptes from '~/pages/Comptes';
import Publications from '~/pages/Publications';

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
          <Route path="relais" element={<Relais />} />
          <Route path="messages" element={<Messages />} />
          <Route path="villages" element={<Navigate to="/relais" replace />} />
          <Route path="reseaux" element={<Reseaux />} />
          <Route path="reseaux/comptes" element={<Comptes />} />
          <Route path="reseaux/publications" element={<Publications />} />
          <Route path="reseaux/calendrier" element={<Navigate to="/reseaux/publications" replace />} />
          <Route path="contenus" element={<Navigate to="/reseaux" replace />} />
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
