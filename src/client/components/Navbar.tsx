import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { MemberBadge } from './MemberBadge';
import { ProfileModal } from './ProfileModal';
import { PWAInstallPrompt } from './PWAInstallPrompt';
import {
  Sun,
  Moon,
  LogOut,
  Shield,
  Home,
  Smartphone,
} from 'lucide-react';

interface NavbarProps {
  currentView: 'dashboard' | 'admin';
  setCurrentView: (view: 'dashboard' | 'admin') => void;
  onGoHome: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  setCurrentView,
  onGoHome,
}) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isPWAInstallOpen, setIsPWAInstallOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors w-full overflow-hidden">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Inline SVG Brand Logo & App Title */}
          <div
            onClick={onGoHome}
            className="flex items-center gap-2 sm:gap-3 cursor-pointer group shrink-0 min-w-0"
          >
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-emerald-600 to-emerald-400 text-white flex items-center justify-center shadow-md shadow-emerald-500/25 group-hover:scale-105 transition-transform p-1 sm:p-1.5 shrink-0">
              <svg viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
                <path d="M160 256h112" stroke="#ffffff" strokeWidth="40" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M160 256l64-64" stroke="#ffffff" strokeWidth="40" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M160 256l64 64" stroke="#ffffff" strokeWidth="40" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M272 256c32 0 64-32 96-96h64" stroke="#ffffff" strokeWidth="40" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M384 128l48 32-32 48" stroke="#ffffff" strokeWidth="40" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M272 256c32 0 64 32 96 96h64" stroke="#ffffff" strokeWidth="40" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M384 384l48-32-32-48" stroke="#ffffff" strokeWidth="40" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="160" cy="256" r="24" fill="#ffffff" />
              </svg>
            </div>
            <div className="truncate">
              <span className="text-base sm:text-lg font-bold bg-gradient-to-r from-emerald-600 to-teal-500 dark:from-emerald-400 dark:to-teal-300 bg-clip-text text-transparent block leading-tight">
                SplitFlow
              </span>
              <span className="hidden sm:block text-[10px] text-slate-400 dark:text-slate-500 font-medium leading-none">
                Gastos Compartidos
              </span>
            </div>
          </div>

          {/* Right Action Icons & Controls */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Install WebApp Button */}
            <button
              onClick={() => setIsPWAInstallOpen(true)}
              className="p-1.5 sm:p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1 text-xs font-semibold"
              title="Instalar como WebApp"
            >
              <Smartphone className="w-4 h-4 text-emerald-500" />
              <span className="hidden md:inline">Instalar App</span>
            </button>

            {/* Dark/Light Mode Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-1.5 sm:p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 sm:w-5 sm:h-5 text-slate-600" />
              )}
            </button>

            {user && (
              <>
                {/* Navigation Buttons */}
                {user.role === 'admin' && (
                  <button
                    onClick={() =>
                      setCurrentView(currentView === 'admin' ? 'dashboard' : 'admin')
                    }
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1 ${
                      currentView === 'admin'
                        ? 'bg-rose-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {currentView === 'admin' ? (
                      <>
                        <Home className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Inicio</span>
                      </>
                    ) : (
                      <>
                        <Shield className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Admin</span>
                      </>
                    )}
                  </button>
                )}

                {/* Profile Trigger */}
                <button
                  onClick={() => setIsProfileOpen(true)}
                  className="flex items-center gap-1.5 p-1 sm:p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title="Editar perfil"
                >
                  <MemberBadge name={user.name} color={user.avatarColor} size="sm" showName={false} />
                  <span className="hidden md:inline text-xs font-medium max-w-[90px] truncate">
                    {user.name}
                  </span>
                </button>

                {/* Logout Button */}
                <button
                  onClick={logout}
                  className="p-1.5 sm:p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                  title="Cerrar sesión"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Profile Modal */}
      {isProfileOpen && (
        <ProfileModal
          isOpen={isProfileOpen}
          onClose={() => setIsProfileOpen(false)}
        />
      )}

      {/* PWA Install Modal Trigger */}
      {isPWAInstallOpen && (
        <PWAInstallPrompt
          forceOpenModal={true}
          onCloseModal={() => setIsPWAInstallOpen(false)}
        />
      )}
    </>
  );
};
