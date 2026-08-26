import React, { useState, useEffect } from 'react';
import { Modal } from './Modal';
import { apiRequest } from '../utils/api';
import { MemberBadge } from './MemberBadge';
import { Search, UserPlus, Check, AlertCircle, Users } from 'lucide-react';

interface RegisteredUser {
  id: string;
  username: string;
  name: string;
  role: string;
  avatar_color?: string;
}

interface InviteMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventId: string;
  existingMemberUserIds: string[];
  onInvited: () => void;
}

export const InviteMembersModal: React.FC<InviteMembersModalProps> = ({
  isOpen,
  onClose,
  eventId,
  existingMemberUserIds,
  onInvited,
}) => {
  const [users, setUsers] = useState<RegisteredUser[]>([]);
  const [search, setSearch] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      fetchUsers();
      setSelectedUserIds([]);
      setSearch('');
      setError('');
    }
  }, [isOpen]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const data = await apiRequest<RegisteredUser[]>('/users');
      setUsers(data);
    } catch (err: any) {
      setError(err.message || 'Error al cargar usuarios');
    } finally {
      setLoading(false);
    }
  };

  const toggleSelectUser = (userId: string) => {
    if (selectedUserIds.includes(userId)) {
      setSelectedUserIds(selectedUserIds.filter((id) => id !== userId));
    } else {
      setSelectedUserIds([...selectedUserIds, userId]);
    }
  };

  const handleSendInvitations = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedUserIds.length === 0) {
      setError('Selecciona al menos un usuario para invitar');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      await apiRequest(`/events/${eventId}/invite`, {
        method: 'POST',
        body: JSON.stringify({ userIds: selectedUserIds }),
      });

      onInvited();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error al enviar invitaciones');
    } finally {
      setSubmitting(false);
    }
  };

  // Filter users: not already in the event, and matching search
  const availableUsers = users.filter((u) => {
    const isAlreadyMember = existingMemberUserIds.includes(u.id);
    if (isAlreadyMember) return false;

    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q);
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Invitar Usuarios al Evento" maxWidth="md">
      <form onSubmit={handleSendInvitations} className="space-y-4">
        {error && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <p className="font-semibold text-slate-700 dark:text-slate-200">👥 Usuarios registrados en el sistema</p>
          <p className="mt-0.5">
            Selecciona a los usuarios que deseas invitar. Recibirán una notificación para aceptar y unirse al grupo de gastos.
          </p>
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por nombre o usuario @..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
          />
        </div>

        {/* User list */}
        <div className="max-h-60 overflow-y-auto space-y-1.5 p-1">
          {loading ? (
            <div className="text-center py-6 text-xs text-slate-400">Cargando usuarios...</div>
          ) : availableUsers.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400">
              {users.length === 0
                ? 'No hay otros usuarios registrados en el sistema por el administrador.'
                : 'No se encontraron más usuarios disponibles para invitar.'}
            </div>
          ) : (
            availableUsers.map((u) => {
              const isSelected = selectedUserIds.includes(u.id);
              return (
                <div
                  key={u.id}
                  onClick={() => toggleSelectUser(u.id)}
                  className={`flex items-center justify-between p-2.5 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MemberBadge name={u.name} color={u.avatar_color} size="sm" showName={false} />
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white block truncate">
                        {u.name}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">@{u.username}</span>
                    </div>
                  </div>

                  <div
                    className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-colors ${
                      isSelected
                        ? 'bg-emerald-500 border-emerald-500 text-white'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="pt-2 flex items-center justify-between border-t border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500">
            {selectedUserIds.length} usuario(s) seleccionado(s)
          </span>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || selectedUserIds.length === 0}
              className="px-5 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-xl text-xs shadow-md shadow-emerald-500/20 transition-all disabled:opacity-50 flex items-center gap-1.5"
            >
              <UserPlus className="w-4 h-4" />
              {submitting ? 'Enviando...' : 'Enviar Invitación'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
