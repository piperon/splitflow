import React, { useState } from 'react';
import { Lock, ShieldAlert, AlertCircle } from 'lucide-react';
import { apiRequest } from '../utils/api';
import { useAuth } from '../context/AuthContext';

const MIN_PASSWORD_LENGTH = 8;

/**
 * Overlay bloqueante que exige al usuario cambiar una contraseña temporal
 * (sembrada o restablecida por un admin) antes de poder usar la aplicación.
 * No es descartable: no tiene botón de cierre ni cierra al hacer clic afuera.
 */
export const ForcePasswordChangeModal: React.FC = () => {
  const { refreshUser, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(`La nueva contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('La confirmación no coincide con la nueva contraseña');
      return;
    }

    setLoading(true);
    try {
      await apiRequest('/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      await refreshUser();
    } catch (err: any) {
      setError(err.message || 'No se pudo actualizar la contraseña');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-6 text-center bg-amber-500/10 border-b border-amber-200/50 dark:border-amber-900/40">
          <div className="w-14 h-14 rounded-2xl bg-amber-500 text-white flex items-center justify-center mx-auto mb-3 shadow-lg">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Cambio de contraseña requerido</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Estás usando una contraseña temporal. Define una nueva para continuar.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-rose-700 dark:text-rose-300 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {[
            { label: 'Contraseña actual (temporal)', value: currentPassword, set: setCurrentPassword, ph: '••••••••' },
            { label: 'Nueva contraseña', value: newPassword, set: setNewPassword, ph: 'Mínimo 8 caracteres' },
            { label: 'Confirmar nueva contraseña', value: confirmPassword, set: setConfirmPassword, ph: 'Repite la contraseña' },
          ].map((f, i) => (
            <div key={i}>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                {f.label}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-3.5 text-slate-400" />
                <input
                  type="password"
                  required
                  placeholder={f.ph}
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>
            </div>
          ))}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl text-sm shadow-lg shadow-amber-500/25 transition-all disabled:opacity-50 mt-2"
          >
            {loading ? 'Guardando...' : 'Guardar y continuar'}
          </button>

          <button
            type="button"
            onClick={logout}
            className="w-full py-2 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-xs font-medium transition-colors"
          >
            Cerrar sesión
          </button>
        </form>
      </div>
    </div>
  );
};
