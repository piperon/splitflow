import React, { useEffect, useState } from 'react';
import { Modal } from './Modal';
import { Download, Share, PlusSquare, Smartphone, X } from 'lucide-react';

interface PWAInstallPromptProps {
  forceOpenModal?: boolean;
  onCloseModal?: () => void;
}

export const PWAInstallPrompt: React.FC<PWAInstallPromptProps> = ({
  forceOpenModal,
  onCloseModal,
}) => {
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

  useEffect(() => {
    if (forceOpenModal) {
      if (deferredPrompt) {
        deferredPrompt.prompt();
      } else {
        setIsIOSModalOpen(true);
      }
    }
  }, [forceOpenModal, deferredPrompt]);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } else {
      setIsIOSModalOpen(true);
    }
  };

  const handleDismissBanner = () => {
    setBannerDismissed(true);
    localStorage.setItem('splitflow_pwa_dismissed', 'true');
  };

  const handleCloseModal = () => {
    setIsIOSModalOpen(false);
    if (onCloseModal) onCloseModal();
  };

  // If running inside installed standalone app, don't show floating banner
  if (isStandalone && !isIOSModalOpen) return null;

  return (
    <>
      {/* Top Floating Installation Banner */}
      {!bannerDismissed && !isStandalone && (
        <div className="bg-emerald-500 text-white px-3 sm:px-4 py-2 text-[11px] sm:text-xs flex items-center justify-between gap-2 shadow-md border-b border-emerald-600 w-full overflow-hidden">
          <div className="flex items-center gap-1.5 font-medium truncate min-w-0">
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Instala <strong>SplitFlow</strong> en tu teléfono.</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleInstallClick}
              className="px-2.5 py-1 bg-white text-emerald-800 font-bold rounded-lg hover:bg-emerald-50 transition-colors flex items-center gap-1 shadow-xs text-[11px]"
            >
              <Download className="w-3 h-3" /> Instalar
            </button>
            <button
              onClick={handleDismissBanner}
              className="p-1 hover:bg-emerald-600 rounded-md transition-colors text-white/80 hover:text-white"
              title="Descartar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Installation Instructions Modal (Android / iOS) */}
      {isIOSModalOpen && (
        <Modal
          isOpen={isIOSModalOpen}
          onClose={handleCloseModal}
          title="Instalar SplitFlow como Web App"
          maxWidth="sm"
        >
          <div className="space-y-4 py-2">
            <div className="text-center">
              <div className="w-14 h-14 bg-emerald-500 text-white rounded-2xl flex items-center justify-center mx-auto mb-2 shadow-lg shadow-emerald-500/30">
                <Smartphone className="w-7 h-7" />
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Agrega SplitFlow a tu Pantalla de Inicio
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Disfruta de una experiencia fluida tipo aplicación nativa en tu móvil:
              </p>
            </div>

            <div className="space-y-3 bg-slate-50 dark:bg-slate-950/60 p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center text-xs shrink-0 mt-0.5">
                  1
                </div>
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    En iPhone / iPad (Safari):
                  </span>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5 flex items-center gap-1">
                    Toca el icono de compartir <Share className="w-3.5 h-3.5 text-emerald-500 inline" />, desplázate y elige <PlusSquare className="w-3.5 h-3.5 text-emerald-500 inline" /> <strong>"Agregar a inicio"</strong>.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center text-xs shrink-0 mt-0.5">
                  2
                </div>
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    En Android (Chrome / Firefox / Edge):
                  </span>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                    Toca el menú de 3 puntos en la esquina superior derecha y selecciona <strong>"Instalar aplicación"</strong> o <strong>"Agregar a la pantalla principal"</strong>.
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={handleCloseModal}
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
