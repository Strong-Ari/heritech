import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import './styles.css';
import { Footer, Header } from '~/components/Chrome';
import Home from '~/pages/Home';
import Visite from '~/pages/Visite';
import Visiter from '~/pages/Visiter';
import Communautes from '~/pages/Communautes';

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function Layout({ children, footer = true }: { children: React.ReactNode; footer?: boolean }) {
  return (
    <>
      <Header />
      <main className={footer ? undefined : 'pad'}>{children}</main>
      {footer ? <Footer /> : null}
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ScrollTop />
      <Routes>
        <Route path="/" element={<Layout><Home /></Layout>} />
        <Route path="/visiter" element={<Layout footer={false}><Visiter /></Layout>} />
        <Route path="/visite" element={<Layout footer={false}><Visite /></Layout>} />
        <Route path="/communautes" element={<Layout><Communautes /></Layout>} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
