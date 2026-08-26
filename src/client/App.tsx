import React, { useState } from 'react';
import { useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { PWAInstallPrompt } from './components/PWAInstallPrompt';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { EventDetail } from './pages/EventDetail';
import { AdminPanel } from './pages/AdminPanel';
import { ForcePasswordChangeModal } from './components/ForcePasswordChangeModal';

export const AppContent: React.FC = () => {
  const { user, loading } = useAuth();
  const [currentView, setCurrentView] = useState<'dashboard' | 'admin'>('dashboard');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="animate-spin w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <PWAInstallPrompt />
        <Login />
      </>
    );
  }

  if (user.mustChangePassword) {
    return <ForcePasswordChangeModal />;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-200">
      <PWAInstallPrompt />
      <Navbar
        currentView={currentView}
        setCurrentView={(view) => {
          setSelectedEventId(null);
          setCurrentView(view);
        }}
        onGoHome={() => {
          setSelectedEventId(null);
          setCurrentView('dashboard');
        }}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        {currentView === 'admin' ? (
          <AdminPanel />
        ) : selectedEventId ? (
          <EventDetail eventId={selectedEventId} onBack={() => setSelectedEventId(null)} />
        ) : (
          <Dashboard onSelectEvent={(id) => setSelectedEventId(id)} />
        )}
      </main>
    </div>
  );
};
