import React, { useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';
import { MemberBadge } from '../components/MemberBadge';
import { Modal } from '../components/Modal';
import { formatDate, formatCurrency } from '../utils/formatters';
import {
  Shield,
  UserPlus,
  KeyRound,
  Trash2,
  Users,
  Calendar,
  DollarSign,
  Activity,
  AlertCircle,
  CheckCircle2,
  Receipt,
} from 'lucide-react';

interface UserItem {
  id: string;
  username: string;
  name: string;
  role: 'admin' | 'user';
  avatar_color?: string;
  created_at: string;
}

interface EventItem {
  id: string;
  name: string;
  description: string;
  currency: string;
  date: string;
  creator_name: string;
  member_count: number;
  total_expenses: number;
  created_at: string;
}

interface ExpenseItem {
  id: string;
  event_name: string;
  title: string;
  amount: number;
  currency: string;
  category: string;
  date: string;
  payer_name: string;
  creator_name: string;
  created_at: string;
}

export const AdminPanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'users' | 'events' | 'expenses'>('users');
  const [users, setUsers] = useState<UserItem[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Modals
  const [isCreateUserOpen, setIsCreateUserOpen] = useState(false);
  const [isResetPasswordOpen, setIsResetPasswordOpen] = useState(false);
  const [selectedUserForReset, setSelectedUserForReset] = useState<UserItem | null>(null);

  // Create User Form state
  const [newUsername, setNewUsername] = useState('');
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'user' | 'admin'>('user');

  // Reset Password state
  const [resetPasswordInput, setResetPasswordInput] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [uData, sData, eData, exData] = await Promise.all([
        apiRequest<UserItem[]>('/admin/users'),
        apiRequest<any>('/admin/stats'),
        apiRequest<EventItem[]>('/admin/events'),
        apiRequest<ExpenseItem[]>('/admin/expenses'),
      ]);
      setUsers(uData);
      setStats(sData);
      setEvents(eData);
      setExpenses(exData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!newUsername.trim() || !newName.trim() || !newPassword) {
      setError('Todos los campos son obligatorios');
      return;
    }

    setActionLoading(true);
    try {
      await apiRequest('/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          username: newUsername.trim().toLowerCase(),
          name: newName.trim(),
          password: newPassword,
          role: newRole,
        }),
      });

      setSuccess(`Usuario "${newUsername}" creado exitosamente`);
      setIsCreateUserOpen(false);
      setNewUsername('');
      setNewName('');
      setNewPassword('');
      fetchData();
    } catch (err: any) {
      setError(err.message || 'Error al crear el usuario');
    } finally {
      setActionLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserForReset || !resetPasswordInput) return;

    setError('');
    setSuccess('');
    setActionLoading(true);

    try {
      await apiRequest(`/admin/users/${selectedUserForReset.id}/reset-password`, {
        method: 'PUT',
        body: JSON.stringify({ newPassword: resetPasswordInput }),
      });

      setSuccess(`Contraseña restablecida para ${selectedUserForReset.username}`);
      setIsResetPasswordOpen(false);
      setSelectedUserForReset(null);
      setResetPasswordInput('');
    } catch (err: any) {
      setError(err.message || 'Error al restablecer contraseña');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteUser = async (user: UserItem) => {
    if (user.username === 'pipe') {
      alert('No se puede eliminar al usuario administrador principal (pipe)');
      return;
    }

    if (!confirm(`¿Eliminar al usuario "${user.name}" (@${user.username})?`)) return;

    try {
      await apiRequest(`/admin/users/${user.id}`, { method: 'DELETE' });
      setSuccess(`Usuario @${user.username} eliminado correctamente`);
      fetchData();
    } catch (err: any) {
      alert(err.message || 'Error al eliminar usuario');
    }
  };

  const handleDeleteEvent = async (event: EventItem) => {
    if (!confirm(`¿Estás seguro de ELIMINAR el evento "${event.name}"? Esta acción borrará todos los gastos y saldos asociados.`)) return;

    try {
      await apiRequest(`/admin/events/${event.id}`, { method: 'DELETE' });
      setSuccess(`Evento "${event.name}" eliminado correctamente`);
      fetchData();
    } catch (err: any) {
      alert(err.message || 'Error al eliminar el evento');
    }
  };

  const handleDeleteExpense = async (expense: ExpenseItem) => {
    if (!confirm(`¿Eliminar el gasto "${expense.title}" ($${expense.amount.toFixed(2)})?`)) return;

    try {
      await apiRequest(`/admin/expenses/${expense.id}`, { method: 'DELETE' });
      setSuccess(`Gasto "${expense.title}" eliminado correctamente`);
      fetchData();
    } catch (err: any) {
      alert(err.message || 'Error al eliminar el gasto');
    }
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-purple-500" />
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Panel de Administración
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Supervisión global y gestión completa de usuarios, eventos y gastos del sistema
          </p>
        </div>

        <button
          onClick={() => {
            setError('');
            setSuccess('');
            setIsCreateUserOpen(true);
          }}
          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-xl text-sm transition-colors shadow-md shadow-emerald-500/20"
        >
          <UserPlus className="w-4 h-4" /> Crear Usuario
        </button>
      </div>

      {/* Global Admin Metrics */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-slate-400">Usuarios Registrados</span>
              <Users className="w-4 h-4 text-purple-500" />
            </div>
            <span className="text-2xl font-bold text-slate-900 dark:text-white mt-2 block">
              {stats.totalUsers}
            </span>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-slate-400">Eventos Totales</span>
              <Calendar className="w-4 h-4 text-blue-500" />
            </div>
            <span className="text-2xl font-bold text-slate-900 dark:text-white mt-2 block">
              {stats.totalEvents}
            </span>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-slate-400">Gastos Registrados</span>
              <Activity className="w-4 h-4 text-amber-500" />
            </div>
            <span className="text-2xl font-bold text-slate-900 dark:text-white mt-2 block">
              {stats.totalExpenses}
            </span>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-slate-400">Volumen Procesado</span>
              <DollarSign className="w-4 h-4 text-emerald-500" />
            </div>
            <span className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-2 block">
              {formatCurrency(stats.totalVolume, 'USD')}
            </span>
          </div>
        </div>
      )}

      {success && (
        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-700 dark:text-emerald-300 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Tabs Control */}
      <div className="flex border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setActiveTab('users')}
          className={`flex items-center gap-2 py-3 px-5 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'users'
              ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <Users className="w-4 h-4" /> Usuarios ({users.length})
        </button>

        <button
          onClick={() => setActiveTab('events')}
          className={`flex items-center gap-2 py-3 px-5 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'events'
              ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <Calendar className="w-4 h-4" /> Eventos ({events.length})
        </button>

        <button
          onClick={() => setActiveTab('expenses')}
          className={`flex items-center gap-2 py-3 px-5 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'expenses'
              ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <Receipt className="w-4 h-4" /> Gastos Globales ({expenses.length})
        </button>
      </div>

      {/* TAB 1: USUARIOS */}
      {activeTab === 'users' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Gestión de Usuarios ({users.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3.5">Usuario</th>
                  <th className="px-6 py-3.5">Nombre</th>
                  <th className="px-6 py-3.5">Rol</th>
                  <th className="px-6 py-3.5">Fecha Creación</th>
                  <th className="px-6 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-6 py-4 font-mono font-semibold text-slate-900 dark:text-white">
                      @{u.username}
                    </td>
                    <td className="px-6 py-4">
                      <MemberBadge name={u.name} color={u.avatar_color} size="sm" />
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                          u.role === 'admin'
                            ? 'bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-400">
                      {formatDate(u.created_at)}
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <button
                        onClick={() => {
                          setSelectedUserForReset(u);
                          setResetPasswordInput('');
                          setError('');
                          setIsResetPasswordOpen(true);
                        }}
                        className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold rounded-lg transition-colors inline-flex items-center gap-1"
                        title="Restablecer Contraseña"
                      >
                        <KeyRound className="w-3.5 h-3.5" /> Password
                      </button>

                      {u.username !== 'pipe' && (
                        <button
                          onClick={() => handleDeleteUser(u)}
                          className="px-2.5 py-1 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 font-semibold rounded-lg transition-colors inline-flex items-center gap-1 border border-rose-200 dark:border-rose-800"
                          title="Eliminar Usuario"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Borrar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: EVENTOS */}
      {activeTab === 'events' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Gestión de Eventos y Viajes ({events.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3.5">Evento</th>
                  <th className="px-6 py-3.5">Creador</th>
                  <th className="px-6 py-3.5">Fecha</th>
                  <th className="px-6 py-3.5">Miembros</th>
                  <th className="px-6 py-3.5">Total Gastado</th>
                  <th className="px-6 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-6 py-4">
                      <span className="font-bold text-slate-900 dark:text-white block">{ev.name}</span>
                      {ev.description && <span className="text-[11px] text-slate-400">{ev.description}</span>}
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300 font-medium">
                      {ev.creator_name || 'Desconocido'}
                    </td>
                    <td className="px-6 py-4 text-slate-400">
                      {formatDate(ev.date)}
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-700 dark:text-slate-300">
                      {ev.member_count} integrantes
                    </td>
                    <td className="px-6 py-4 font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(ev.total_expenses, ev.currency)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleDeleteEvent(ev)}
                        className="px-2.5 py-1 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 font-semibold rounded-lg transition-colors inline-flex items-center gap-1 border border-rose-200 dark:border-rose-800"
                        title="Borrar Evento"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Borrar Evento
                      </button>
                    </td>
                  </tr>
                ))}
                {events.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400">
                      No hay eventos registrados en el sistema.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: GASTOS GLOBALES */}
      {activeTab === 'expenses' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Auditoría y Borrado de Gastos ({expenses.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3.5">Gasto</th>
                  <th className="px-6 py-3.5">Evento</th>
                  <th className="px-6 py-3.5">Pagador</th>
                  <th className="px-6 py-3.5">Fecha</th>
                  <th className="px-6 py-3.5">Monto</th>
                  <th className="px-6 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {expenses.map((ex) => (
                  <tr key={ex.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-6 py-4">
                      <span className="font-bold text-slate-900 dark:text-white block">{ex.title}</span>
                      <span className="text-[10px] uppercase font-bold text-slate-400">{ex.category}</span>
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-700 dark:text-slate-300">
                      {ex.event_name}
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300">
                      {ex.payer_name}
                    </td>
                    <td className="px-6 py-4 text-slate-400">
                      {formatDate(ex.date)}
                    </td>
                    <td className="px-6 py-4 font-mono font-bold text-slate-900 dark:text-white">
                      {formatCurrency(ex.amount, ex.currency)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleDeleteExpense(ex)}
                        className="px-2.5 py-1 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 font-semibold rounded-lg transition-colors inline-flex items-center gap-1 border border-rose-200 dark:border-rose-800"
                        title="Borrar Gasto"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Borrar Gasto
                      </button>
                    </td>
                  </tr>
                ))}
                {expenses.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400">
                      No hay gastos registrados en el sistema.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      {isCreateUserOpen && (
        <Modal
          isOpen={isCreateUserOpen}
          onClose={() => setIsCreateUserOpen(false)}
          title="Crear Nuevo Usuario (Admin)"
          maxWidth="md"
        >
          <form onSubmit={handleCreateUser} className="space-y-4">
            {error && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg text-rose-700 dark:text-rose-300 text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Nombre de Usuario *
              </label>
              <input
                type="text"
                required
                placeholder="ej. juan, maria"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Nombre Completo *
              </label>
              <input
                type="text"
                required
                placeholder="ej. Juan Pérez"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Contraseña Inicial *
              </label>
              <input
                type="password"
                required
                minLength={4}
                placeholder="••••••••"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Rol del Usuario
              </label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as any)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                <option value="user">Usuario Estándar (user)</option>
                <option value="admin">Administrador (admin)</option>
              </select>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={actionLoading}
                className="w-full py-2.5 px-4 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-lg text-sm transition-colors shadow-sm disabled:opacity-50"
              >
                {actionLoading ? 'Creando...' : 'Crear Usuario'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Reset Password Modal */}
      {isResetPasswordOpen && selectedUserForReset && (
        <Modal
          isOpen={isResetPasswordOpen}
          onClose={() => setIsResetPasswordOpen(false)}
          title={`Restablecer Contraseña para @${selectedUserForReset.username}`}
          maxWidth="sm"
        >
          <form onSubmit={handleResetPassword} className="space-y-4">
            {error && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg text-rose-700 dark:text-rose-300 text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Nueva Contraseña *
              </label>
              <input
                type="password"
                required
                minLength={4}
                placeholder="Escribe la nueva contraseña"
                value={resetPasswordInput}
                onChange={(e) => setResetPasswordInput(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={actionLoading}
                className="w-full py-2.5 px-4 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-lg text-sm transition-colors shadow-sm disabled:opacity-50"
              >
                {actionLoading ? 'Restableciendo...' : 'Guardar Nueva Contraseña'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
