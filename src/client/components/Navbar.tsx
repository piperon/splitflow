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
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Inline SVG Brand Logo & App Title */}
          <div
            onClick={onGoHome}
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-600 to-emerald-400 text-white flex items-center justify-center shadow-lg shadow-emerald-500/25 group-hover:scale-105 transition-transform p-1.5">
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
            <div>
              <span className="text-lg font-bold bg-gradient-to-r from-emerald-600 to-teal-500 dark:from-emerald-400 dark:to-teal-300 bg-clip-text text-transparent">
                SplitFlow
              </span>
              <span className="block text-[10px] text-slate-400 dark:text-slate-500 font-medium leading-none">
                Gastos Compartidos
              </span>
            </div>
          </div>

          {/* Right Action Icons & Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Install WebApp Button */}
            <button
              onClick={() => setIsPWAInstallOpen(true)}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 text-xs font-semibold"
              title="Instalar como WebApp"
            >
              <Smartphone className="w-4 h-4 text-emerald-500" />
              <span className="hidden sm:inline">Instalar App</span>
            </button>

            {/* Dark/Light Mode Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            >
              {theme === 'dark' ? (
                <Sun className="w-5 h-5 text-amber-400" />
              ) : (
                <Moon className="w-5 h-5 text-slate-600" />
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
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                      currentView === 'admin'
                        ? 'bg-rose-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {currentView === 'admin' ? (
                      <>
                        <Home className="w-3.5 h-3.5" /> Inicio
                      </>
                    ) : (
                      <>
                        <Shield className="w-3.5 h-3.5" /> Admin
                      </>
                    )}
                  </button>
                )}

                {/* Profile Trigger */}
                <button
                  onClick={() => setIsProfileOpen(true)}
                  className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title="Editar perfil"
                >
                  <MemberBadge name={user.name} color={user.avatarColor} size="sm" />
                  <span className="hidden md:inline text-xs font-medium max-w-[100px] truncate">
                    {user.name}
                  </span>
                </button>

                {/* Logout Button */}
                <button
                  onClick={logout}
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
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
