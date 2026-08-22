import React, { useEffect, useState } from 'react';
import { Modal } from './Modal';
import { Download, Share, PlusSquare, Smartphone, CheckCircle2, X } from 'lucide-react';

export const PWAInstallPrompt: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIOSModalOpen, setIsIOSModalOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(() => {
    return localStorage.getItem('splitflow_pwa_dismissed') === 'true';
  });

  useEffect(() => {
    // Detect if already installed / standalone mode
    const inStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;
    setIsStandalone(inStandalone);

    // Detect iOS
    const userAgent = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(iosDevice);

    // Listen for beforeinstallprompt event on Android/Chrome
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      // Android / Chrome / Edge
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } else if (isIOS) {
      // iPhone / iPad modal guide
      setIsIOSModalOpen(true);
    }
  };

  const handleDismissBanner = () => {
    setBannerDismissed(true);
    localStorage.setItem('splitflow_pwa_dismissed', 'true');
  };

  // If already running inside installed standalone app, don't show prompt
  if (isStandalone) return null;

  // If no install prompt available and not on iOS, don't show
  if (!deferredPrompt && !isIOS) return null;

  return (
    <>
      {/* Navbar Install Button & Top Banner */}
      {!bannerDismissed && (
        <div className="bg-emerald-500 text-white px-4 py-2 text-xs flex items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2 font-medium">
            <Smartphone className="w-4 h-4 shrink-0" />
            <span>Instala <strong>SplitFlow</strong> en tu pantalla de inicio para un acceso más rápido.</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleInstallClick}
              className="px-3 py-1 bg-white text-emerald-800 font-bold rounded-lg hover:bg-emerald-50 transition-colors flex items-center gap-1 shadow-xs"
            >
              <Download className="w-3.5 h-3.5" /> Instalar App
            </button>
            <button
              onClick={handleDismissBanner}
              className="p-1 hover:bg-emerald-600 rounded-md transition-colors text-white/80 hover:text-white"
              title="Descartar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* iOS Installation Instructions Modal */}
      {isIOSModalOpen && (
        <Modal
          isOpen={isIOSModalOpen}
          onClose={() => setIsIOSModalOpen(false)}
          title="Instalar SplitFlow en iPhone / iPad"
          maxWidth="sm"
        >
          <div className="space-y-4 py-2">
            <div className="text-center">
              <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mx-auto mb-2 font-bold text-xl">
                S
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Agrega la app a tu pantalla de inicio
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Sigue estos sencillos pasos en Safari para usar SplitFlow como una aplicación nativa:
              </p>
            </div>

            <div className="space-y-3 bg-slate-50 dark:bg-slate-950/60 p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center text-xs shrink-0 mt-0.5">
                  1
                </div>
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">Presiona el botón Compartir</span>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5 flex items-center gap-1">
                    Toca el icono de compartir <Share className="w-3.5 h-3.5 text-emerald-500 inline" /> en la barra inferior de Safari.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center text-xs shrink-0 mt-0.5">
                  2
                </div>
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">Selecciona "Agregar al inicio"</span>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5 flex items-center gap-1">
                    Desplázate hacia abajo y elige <PlusSquare className="w-3.5 h-3.5 text-emerald-500 inline" /> "Agregar a inicio".
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center text-xs shrink-0 mt-0.5">
                  3
                </div>
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">¡Listo!</span>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                    Abre SplitFlow directamente desde tu pantalla de inicio sin barra de navegación.
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={() => setIsIOSModalOpen(false)}
              className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-xl text-xs transition-colors shadow-xs"
            >
              Entendido
            </button>
          </div>
        </Modal>
      )}
    </>
  );
};
