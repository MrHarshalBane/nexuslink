import React, { useState, useEffect, useCallback } from 'react';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { DataProvider, useData } from './context/DataContext';
import Header from './components/Header';
import Footer from './components/Footer';
import MobileBottomNav from './components/MobileBottomNav';
import AuthModal from './components/AuthModal';
import CampaignModal from './components/CampaignModal';
import LandingView from './views/LandingView';
import BrandView from './views/BrandView';
import PromoterView from './views/PromoterView';
import AdminView from './views/AdminView';

const VALID_TABS = ['landing', 'brand', 'promoter', 'admin'];

function AppShell() {
  const { refreshAll } = useData();
  const [activeTab, setActiveTab] = useState(() => {
    const hash = window.location.hash.replace('#', '');
    return VALID_TABS.includes(hash) ? hash : 'landing';
  });

  const navigateTab = useCallback((tabName) => {
    if (!VALID_TABS.includes(tabName)) return;
    setActiveTab(tabName);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace('#', '');
      if (VALID_TABS.includes(hash)) {
        navigateTab(hash);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [navigateTab]);

  return (
    <>
      <div className="ambient-glow" />
      <Header activeTab={activeTab} onNavigate={navigateTab} />

      <main className="app-main">
        {activeTab === 'landing' && <LandingView />}
        {activeTab === 'brand' && <BrandView />}
        {activeTab === 'promoter' && <PromoterView />}
        {activeTab === 'admin' && <AdminView />}
      </main>

      <Footer />
      <MobileBottomNav activeTab={activeTab} onNavigate={navigateTab} />
      <AuthModal onNavigate={navigateTab} />
      <CampaignModal />
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <DataProvider>
          <AppShell />
        </DataProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
