import React, { useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate, formatDateTime } from '../utils/formatters';
import { MemberBadge } from '../components/MemberBadge';
import { AddExpenseModal } from '../components/AddExpenseModal';
import { AddSettlementModal } from '../components/AddSettlementModal';
import {
  ArrowLeft,
  Plus,
  Receipt,
  Scale,
  Sparkles,
  History,
  Trash2,
  Calendar,
  Users,
  DollarSign,
  UserPlus,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';

interface EventDetailProps {
  eventId: string;
  onBack: () => void;
}

export const EventDetail: React.FC<EventDetailProps> = ({ eventId, onBack }) => {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'expenses' | 'balances' | 'suggested' | 'activity'>('expenses');

  // Modals
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [isAddSettlementOpen, setIsAddSettlementOpen] = useState(false);
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');

  // Prefill settlement state
  const [settlementPrefill, setSettlementPrefill] = useState<{
    fromId?: string;
    toId?: string;
    amount?: number;
  }>({});

  const fetchDetail = async () => {
    try {
      setLoading(true);
      const res = await apiRequest(`/events/${eventId}`);
      setData(res);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [eventId]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;

    try {
      await apiRequest(`/events/${eventId}`, {
        method: 'PUT',
        body: JSON.stringify({ newMemberName: newMemberName.trim() }),
      });
      setNewMemberName('');
      setIsAddMemberOpen(false);
      fetchDetail();
    } catch (err: any) {
      alert(err.message || 'Error al añadir miembro');
    }
  };

  const handleDeleteEvent = async () => {
    if (!data?.event) return;
    if (!confirm(`¿Estás seguro de eliminar el evento "${data.event.name}"? Se borrarán todos los gastos registrados.`)) return;

    try {
      await apiRequest(`/events/${eventId}`, { method: 'DELETE' });
      onBack();
    } catch (err: any) {
      alert(err.message || 'Error al eliminar evento');
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
    if (!confirm('¿Estás seguro de eliminar este gasto?')) return;
    try {
      await apiRequest(`/events/${eventId}/expenses/${expenseId}`, { method: 'DELETE' });
      fetchDetail();
    } catch (err: any) {
      alert(err.message || 'Error al eliminar gasto');
    }
  };

  const handleDeleteSettlement = async (settlementId: string) => {
    if (!confirm('¿Estás seguro de eliminar este registro de pago?')) return;
    try {
      await apiRequest(`/events/${eventId}/settlements/${settlementId}`, { method: 'DELETE' });
      fetchDetail();
    } catch (err: any) {
      alert(err.message || 'Error al eliminar pago');
    }
  };

  const openPrefilledSettlement = (fromId: string, toId: string, amount: number) => {
    setSettlementPrefill({ fromId, toId, amount });
    setIsAddSettlementOpen(true);
  };

  if (loading || !data) {
    return (
      <div className="py-20 text-center text-slate-400">
        <div className="animate-spin w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full mx-auto mb-3" />
        Cargando detalles del evento...
      </div>
    );
  }

  const { event, members, expenses, settlements, activityLogs, balances, suggestedSettlements } = data;

  const totalSpent = expenses.reduce((sum: number, ex: any) => sum + ex.amount, 0);

  return (
    <div className="space-y-6 pb-16">
      {/* Back Button & Top Actions */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Volver al Dashboard
        </button>

        {user?.role === 'admin' && (
          <button
            onClick={handleDeleteEvent}
            className="px-3 py-1.5 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" /> Eliminar Evento (Admin)
          </button>
        )}
      </div>

      {/* Main Event Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300">
                {event.currency}
              </span>
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> {formatDate(event.date)}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              {event.name}
            </h1>
            {event.description && (
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                {event.description}
              </p>
            )}

            {/* Member badges */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-400 mr-1 flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> Miembros ({members.length}):
              </span>
              {members.map((m: any) => (
                <MemberBadge key={m.id} name={m.name} color={m.avatar_color} size="sm" />
              ))}
              <button
                onClick={() => setIsAddMemberOpen(!isAddMemberOpen)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
                title="Añadir miembro"
              >
                <UserPlus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Quick add member input inline */}
            {isAddMemberOpen && (
              <form onSubmit={handleAddMember} className="mt-3 flex gap-2 max-w-sm">
                <input
                  type="text"
                  required
                  placeholder="Nombre del integrante"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-xs rounded-lg transition-colors"
                >
                  Agregar
                </button>
              </form>
            )}
          </div>

          {/* Stat metrics & actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 bg-slate-50 dark:bg-slate-950/60 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Gasto Total Acumulado</span>
              <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                {formatCurrency(totalSpent, event.currency)}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 shrink-0">
              <button
                onClick={() => setIsAddExpenseOpen(true)}
                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-xl text-xs transition-colors shadow-sm"
              >
                <Plus className="w-4 h-4" /> Añadir Gasto
              </button>

              <button
                onClick={() => {
                  setSettlementPrefill({});
                  setIsAddSettlementOpen(true);
                }}
                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-800 dark:bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-xl text-xs transition-colors shadow-sm"
              >
                <DollarSign className="w-4 h-4 text-emerald-400" /> Registrar Pago
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        <button
          onClick={() => setActiveTab('expenses')}
          className={`flex items-center gap-2 py-3 px-5 text-sm font-semibold border-b-2 transition-colors shrink-0 ${
            activeTab === 'expenses'
              ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <Receipt className="w-4 h-4" /> Gastos ({expenses.length})
        </button>

        <button
          onClick={() => setActiveTab('balances')}
          className={`flex items-center gap-2 py-3 px-5 text-sm font-semibold border-b-2 transition-colors shrink-0 ${
            activeTab === 'balances'
              ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <Scale className="w-4 h-4" /> Balances Individuales
        </button>

        <button
          onClick={() => setActiveTab('suggested')}
          className={`flex items-center gap-2 py-3 px-5 text-sm font-semibold border-b-2 transition-colors shrink-0 ${
            activeTab === 'suggested'
              ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <Sparkles className="w-4 h-4 text-emerald-500" /> Liquidación Sugerida ({suggestedSettlements.length})
        </button>

        <button
          onClick={() => setActiveTab('activity')}
          className={`flex items-center gap-2 py-3 px-5 text-sm font-semibold border-b-2 transition-colors shrink-0 ${
            activeTab === 'activity'
              ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <History className="w-4 h-4" /> Actividad ({activityLogs.length})
        </button>
      </div>

      {/* TAB 1: GASTOS */}
      {activeTab === 'expenses' && (
        <div className="space-y-4">
          {expenses.length === 0 ? (
            <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
              <Receipt className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Aún no hay gastos registrados</h3>
              <p className="text-xs text-slate-400 mt-1">Haz clic en "+ Añadir Gasto" para registrar la primera cuenta.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {expenses.map((expense: any) => (
                <div
                  key={expense.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {expense.category}
                        </span>
                        <span className="text-xs text-slate-400">{formatDate(expense.date)}</span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        {expense.title}
                      </h3>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>Pagado por</span>
                        <MemberBadge name={expense.payer_name} color={expense.payer_avatar_color} size="sm" />
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-lg font-bold font-mono text-slate-900 dark:text-white block">
                        {formatCurrency(expense.amount, expense.currency)}
                      </span>
                      <button
                        onClick={() => handleDeleteExpense(expense.id)}
                        className="text-xs text-slate-400 hover:text-rose-600 transition-colors mt-1 inline-flex items-center gap-1"
                        title="Eliminar este gasto"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Eliminar
                      </button>
                    </div>
                  </div>

                  {/* Splits summary breakdown */}
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] font-semibold uppercase text-slate-400 block mb-2">
                      División ({expense.split_type === 'equal' ? 'Equitativa' : expense.split_type}):
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {expense.splits.map((s: any) => (
                        <div
                          key={s.id}
                          className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 dark:bg-slate-800/60 rounded-lg text-xs font-medium border border-slate-100 dark:border-slate-800"
                        >
                          <span className="text-slate-700 dark:text-slate-300">{s.member_name}:</span>
                          <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                            ${s.amount.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: BALANCES INDIVIDUALES */}
      {activeTab === 'balances' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {balances.map((b: any) => {
            const isCreditor = b.netBalance > 0;
            const isDebtor = b.netBalance < 0;

            return (
              <div
                key={b.memberId}
                className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <MemberBadge name={b.memberName} color={b.avatarColor} size="md" />
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold font-mono ${
                        isCreditor
                          ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300'
                          : isDebtor
                          ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {isCreditor ? `Le deben +${formatCurrency(b.netBalance, event.currency)}` : ''}
                      {isDebtor ? `Debe -${formatCurrency(Math.abs(b.netBalance), event.currency)}` : ''}
                      {!isCreditor && !isDebtor ? 'Al día (Balance $0.00)' : ''}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 dark:bg-slate-950/60 p-3 rounded-xl">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Total Pagado</span>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {formatCurrency(b.totalPaid, event.currency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Total Consumido</span>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {formatCurrency(b.totalOwed, event.currency)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Direct Settlements history for member */}
                {(b.totalSettledPaid > 0 || b.totalSettledReceived > 0) && (
                  <div className="mt-3 pt-2 text-[11px] text-slate-400 flex items-center justify-between">
                    <span>Reembolsos pagados: ${b.totalSettledPaid.toFixed(2)}</span>
                    <span>Reembolsos recibidos: ${b.totalSettledReceived.toFixed(2)}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: LIQUIDACIÓN SUGERIDA (MinFlow Algorithm) */}
      {activeTab === 'suggested' && (
        <div className="space-y-6">
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Algoritmo de Minimización de Transferencias
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Transacciones mínimas calculadas para saldar todas las deudas del grupo en el menor número posible de pagos directos.
                </p>
              </div>
            </div>
          </div>

          {suggestedSettlements.length === 0 ? (
            <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">¡Todas las deudas están saldadas!</h3>
              <p className="text-xs text-slate-400 mt-1">Nadie debe nada en este evento.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {suggestedSettlements.map((s: any, idx: number) => {
                const fromMem = members.find((m: any) => m.id === s.fromMemberId);
                const toMem = members.find((m: any) => m.id === s.toMemberId);

                return (
                  <div
                    key={idx}
                    className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <div className="flex items-center gap-2">
                        <MemberBadge name={s.fromMemberName} color={fromMem?.avatar_color} size="sm" />
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-bold">
                        <ArrowRight className="w-4 h-4" />
                      </div>

                      <div className="flex items-center gap-2">
                        <MemberBadge name={s.toMemberName} color={toMem?.avatar_color} size="sm" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-950/60 p-3 rounded-xl">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Monto a Saldar</span>
                        <span className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(s.amount, s.currency)}
                        </span>
                      </div>

                      <button
                        onClick={() => openPrefilledSettlement(s.fromMemberId, s.toMemberId, s.amount)}
                        className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-xs rounded-lg transition-colors shadow-xs"
                      >
                        Registrar Pago
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Registered direct settlements log */}
          {settlements.length > 0 && (
            <div className="mt-8">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                Pagos Realizados ({settlements.length})
              </h4>
              <div className="space-y-2">
                {settlements.map((st: any) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{st.from_member_name}</span>
                      <span className="text-slate-400">pagó a</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{st.to_member_name}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(st.amount, st.currency)}
                      </span>
                      <button
                        onClick={() => handleDeleteSettlement(st.id)}
                        className="text-slate-400 hover:text-rose-600 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: ACTIVIDAD */}
      {activeTab === 'activity' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="space-y-4">
            {activityLogs.map((log: any) => (
              <div key={log.id} className="flex items-start gap-3 text-xs pb-3 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0">
                <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 font-bold shrink-0">
                  {log.user_name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">{log.user_name} </span>
                  <span className="text-slate-600 dark:text-slate-400">{log.action}</span>
                  <span className="block text-[10px] text-slate-400 mt-0.5">{formatDateTime(log.created_at)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Expense Modal */}
      {isAddExpenseOpen && (
        <AddExpenseModal
          isOpen={isAddExpenseOpen}
          onClose={() => setIsAddExpenseOpen(false)}
          eventId={eventId}
          currency={event.currency}
          members={members}
          onExpenseAdded={fetchDetail}
        />
      )}

      {/* Add Settlement Modal */}
      {isAddSettlementOpen && (
        <AddSettlementModal
          isOpen={isAddSettlementOpen}
          onClose={() => setIsAddSettlementOpen(false)}
          eventId={eventId}
          currency={event.currency}
          members={members}
          initialFromId={settlementPrefill.fromId}
          initialToId={settlementPrefill.toId}
          initialAmount={settlementPrefill.amount}
          onSettlementAdded={fetchDetail}
        />
      )}
    </div>
  );
};
