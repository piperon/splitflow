import React, { useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate, formatDateTime } from '../utils/formatters';
import { MemberBadge } from '../components/MemberBadge';
import { AddExpenseModal, CATEGORIES } from '../components/AddExpenseModal';
import { AddSettlementModal } from '../components/AddSettlementModal';
import { InviteMembersModal } from '../components/InviteMembersModal';
import { EventReportModal } from '../components/EventReportModal';
import { Modal } from '../components/Modal';
import { downloadEventCSV } from '../utils/csvExporter';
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
  Store,
  Paperclip,
  Clock,
  Check,
  X,
  FileSpreadsheet,
  BarChart3,
} from 'lucide-react';

interface EventDetailProps {
  eventId: string;
  onBack: () => void;
}

export const EventDetail: React.FC<EventDetailProps> = ({ eventId, onBack }) => {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'expenses' | 'balances' | 'suggested' | 'report' | 'activity'>('expenses');

  // Lightbox Modal for Attachment
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Modals
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [isAddSettlementOpen, setIsAddSettlementOpen] = useState(false);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  // Prefill settlement state
  const [settlementPrefill, setSettlementPrefill] = useState<{
    fromId?: string;
    toId?: string;
    amount?: number;
  }>({});

  const [invitationLoading, setInvitationLoading] = useState(false);

  const fetchDetail = async () => {
    try {
      setLoading(true);
      const res = await apiRequest(`/events/${eventId}`);
      setData(res);
    } catch (e: any) {
      console.error(e);
      alert(e.message || 'Error al cargar evento');
      onBack();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [eventId]);

  const handleAcceptInvitation = async () => {
    if (!data?.userMember?.id) return;
    setInvitationLoading(true);
    try {
      await apiRequest(`/invitations/${data.userMember.id}/accept`, { method: 'POST' });
      fetchDetail();
    } catch (err: any) {
      alert(err.message || 'Error al aceptar invitación');
    } finally {
      setInvitationLoading(false);
    }
  };

  const handleRejectInvitation = async () => {
    if (!data?.userMember?.id) return;
    if (!confirm('¿Estás seguro de rechazar la invitación a este evento?')) return;
    setInvitationLoading(true);
    try {
      await apiRequest(`/invitations/${data.userMember.id}/reject`, { method: 'POST' });
      onBack();
    } catch (err: any) {
      alert(err.message || 'Error al rechazar invitación');
      setInvitationLoading(false);
    }
  };

  const handleDeleteMember = async (member: any) => {
    if (!confirm(`¿Remover a "${member.name}" de este evento?`)) return;
    try {
      await apiRequest(`/events/${eventId}/members/${member.id}`, { method: 'DELETE' });
      fetchDetail();
    } catch (err: any) {
      alert(err.message || 'Error al remover participante');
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

  if (loading || !data) {
    return (
      <div className="py-12 text-center text-slate-400">
        <div className="animate-spin w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full mx-auto mb-3" />
        Cargando detalles del evento...
      </div>
    );
  }

  const { event, members, expenses, settlements, activityLogs, balanceSummary, isPendingInvitation, canEdit } = data;
  const { memberBalances, suggestedSettlements, totalSpent } = balanceSummary;
  const activeMembers = members.filter((m: any) => !m.status || m.status === 'accepted');

  const existingMemberUserIds = members
    .map((m: any) => m.user_id)
    .filter((id: any): id is string => !!id);

  return (
    <div className="space-y-6 pb-16">
      {/* Back button & Action shortcuts */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-emerald-500 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Volver al Dashboard
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => downloadEventCSV(eventId, event.name)}
            className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors border border-slate-200 dark:border-slate-700"
            title="Exportar a archivo Excel / CSV"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
            <span className="hidden sm:inline">Exportar</span> CSV
          </button>

          <button
            onClick={() => setIsReportModalOpen(true)}
            className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors border border-emerald-200 dark:border-emerald-800/60"
            title="Generar e imprimir reporte"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Ver</span> Reporte
          </button>
        </div>
      </div>

      {/* Pending Invitation Alert Banner */}
      {isPendingInvitation && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-500/50 rounded-2xl p-4 sm:p-5 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                Invitación pendiente para este evento
              </h3>
              <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                Has sido invitado a participar. Acepta la invitación para colaborar, registrar cuentas y dividir gastos.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={handleRejectInvitation}
              disabled={invitationLoading}
              className="px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/60 rounded-xl transition-colors flex items-center gap-1 disabled:opacity-50"
            >
              <X className="w-3.5 h-3.5" /> Rechazar
            </button>
            <button
              onClick={handleAcceptInvitation}
              disabled={invitationLoading}
              className="px-4 py-2 text-xs font-semibold bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl shadow-md transition-colors flex items-center gap-1.5 disabled:opacity-50"
            >
              <Check className="w-4 h-4" /> {invitationLoading ? 'Aceptando...' : 'Aceptar Invitación'}
            </button>
          </div>
        </div>
      )}

      {/* Header Banner Card with Cover Photo */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        {event.image_url && (
          <div className="h-48 sm:h-64 w-full relative overflow-hidden bg-slate-950">
            <img src={event.image_url} alt={event.name} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />
            <div className="absolute bottom-4 left-6 right-6 flex items-end justify-between">
              <div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500 text-white shadow-md mb-2 inline-block">
                  {event.currency}
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white">{event.name}</h1>
              </div>
            </div>
          </div>
        )}

        <div className="p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
            <div>
              {!event.image_url && (
                <div className="flex items-center gap-2 mb-2">
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300">
                    {event.currency}
                  </span>
                  <span className="text-xs text-slate-400 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> {formatDate(event.date)}
                  </span>
                </div>
              )}

              {!event.image_url && (
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                  {event.name}
                </h1>
              )}

              {event.description && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
                  {event.description}
                </p>
              )}

              {/* Members row with status indicators */}
              <div className="mt-4 flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-slate-400 mr-1 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" /> Participantes ({activeMembers.length} activos):
                </span>

                {members.map((m: any) => {
                  const isPending = m.status === 'pending';
                  return (
                    <div
                      key={m.id}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                        isPending
                          ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800/60'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-transparent'
                      }`}
                    >
                      <MemberBadge name={m.name} color={m.avatar_color} size="sm" showName={false} />
                      <span className="truncate max-w-[120px]">{m.name}</span>
                      {isPending && (
                        <span className="text-[10px] bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-100 px-1.5 py-0.2 rounded-full font-bold">
                          Pendiente
                        </span>
                      )}

                      {(user?.role === 'admin' || event.created_by === user?.id) && (
                        <button
                          onClick={() => handleDeleteMember(m)}
                          className="hover:text-rose-500 text-slate-400 ml-0.5"
                          title="Remover participante"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}

                {canEdit && (
                  <button
                    onClick={() => setIsInviteModalOpen(true)}
                    className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1 transition-colors border border-emerald-200 dark:border-emerald-800/60 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Invitar Usuarios
                  </button>
                )}

                {(user?.role === 'admin' || event.created_by === user?.id) && (
                  <button
                    onClick={handleDeleteEvent}
                    className="ml-auto px-3 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                    title="Eliminar evento"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Eliminar Evento
                  </button>
                )}
              </div>
            </div>

            {/* Stat metrics & actions */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 bg-slate-50 dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Gasto Total Acumulado</span>
                <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                  {formatCurrency(totalSpent, event.currency)}
                </span>
              </div>

              {canEdit && (
                <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                  <button
                    onClick={() => setIsAddExpenseOpen(true)}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-xl text-xs transition-colors shadow-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Añadir Gasto
                  </button>

                  <button
                    onClick={() => {
                      setSettlementPrefill({});
                      setIsAddSettlementOpen(true);
                    }}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-800 dark:bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-xl text-xs transition-colors shadow-sm cursor-pointer"
                  >
                    <DollarSign className="w-4 h-4 text-emerald-400" /> Registrar Pago
                  </button>
                </div>
              )}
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
          onClick={() => setActiveTab('report')}
          className={`flex items-center gap-2 py-3 px-5 text-sm font-semibold border-b-2 transition-colors shrink-0 ${
            activeTab === 'report'
              ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <BarChart3 className="w-4 h-4 text-teal-500" /> Reporte & Métricas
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
              {expenses.map((expense: any) => {
                const catObj = CATEGORIES.find((c) => c.id === expense.category) || CATEGORIES[5];
                const CatIcon = catObj.icon;

                return (
                  <div
                    key={expense.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          {/* Category Badge */}
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold text-white uppercase tracking-wider ${catObj.color}`}>
                            <CatIcon className="w-3 h-3" /> {expense.category || 'General'}
                          </span>

                          {/* Location / Store Badge if present */}
                          {expense.location_store && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              <Store className="w-3 h-3 text-slate-400" /> {expense.location_store}
                            </span>
                          )}

                          <span className="text-xs text-slate-400">{formatDate(expense.date)}</span>
                        </div>

                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          {expense.title}
                        </h3>

                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span>Pagado por</span>
                          <MemberBadge name={expense.payer_name} color={expense.payer_color} size="sm" />
                          {expense.creator_name && (
                            <span className="text-[10px] text-slate-400">
                              (Registrado por {expense.creator_name})
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center sm:items-end gap-3 sm:flex-col justify-between w-full sm:w-auto">
                        <span className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                          {formatCurrency(expense.amount, expense.currency)}
                        </span>

                        <div className="flex items-center gap-2">
                          {/* Attachment Button / Thumbnail */}
                          {expense.attachment_url && (
                            <button
                              onClick={() => setLightboxImage(expense.attachment_url)}
                              className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors border border-emerald-200 dark:border-emerald-800/60"
                              title="Ver recibo / imagen adjunta"
                            >
                              <Paperclip className="w-3.5 h-3.5" /> Ver Adjunto
                            </button>
                          )}

                          {/* Delete Expense */}
                          {(user?.role === 'admin' || expense.created_by === user?.id || event.created_by === user?.id) && (
                            <button
                              onClick={() => handleDeleteExpense(expense.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                              title="Eliminar este gasto"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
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
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: BALANCES INDIVIDUALES */}
      {activeTab === 'balances' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {memberBalances.map((m: any) => (
            <div
              key={m.memberId}
              className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <MemberBadge name={m.memberName} color={m.avatarColor} size="md" />
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{m.memberName}</h4>
                  <div className="text-[11px] text-slate-400 space-x-2">
                    <span>Pagó: ${m.totalPaid.toFixed(2)}</span>
                    <span>•</span>
                    <span>Consumió: ${m.totalOwed.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              <div className="text-right">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Balance Neto</span>
                <span
                  className={`text-sm font-bold font-mono px-2.5 py-1 rounded-lg ${
                    m.netBalance > 0
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      : m.netBalance < 0
                      ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {m.netBalance > 0 ? '+' : ''}
                  {formatCurrency(m.netBalance, event.currency)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: LIQUIDACIÓN SUGERIDA (MINFLOW ALGORITHM) */}
      {activeTab === 'suggested' && (
        <div className="space-y-4">
          <div className="bg-emerald-50 dark:bg-emerald-950/40 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <h4 className="font-bold text-emerald-900 dark:text-emerald-200">
                Minimización de Transacciones (Algoritmo MinFlow)
              </h4>
              <p className="text-emerald-700 dark:text-emerald-400 mt-0.5">
                El sistema ha calculado el menor número posible de transferencias para saldar todas las deudas del grupo con 100% de precisión matemática.
              </p>
            </div>
          </div>

          {suggestedSettlements.length === 0 ? (
            <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">¡Todas las deudas están saldadas!</h3>
              <p className="text-xs text-slate-400 mt-1">Nadie debe dinero en este evento.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {suggestedSettlements.map((s: any, idx: number) => (
                <div
                  key={idx}
                  className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <MemberBadge name={s.fromMemberName} color={s.fromAvatarColor} size="md" />
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-slate-800 dark:text-slate-200">{s.fromMemberName}</span>
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                      <MemberBadge name={s.toMemberName} color={s.toAvatarColor} size="md" />
                      <span className="font-semibold text-xs text-slate-800 dark:text-slate-200">{s.toMemberName}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                    <span className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(s.amount, event.currency)}
                    </span>

                    {canEdit && (
                      <button
                        onClick={() => {
                          setSettlementPrefill({
                            fromId: s.fromMemberId,
                            toId: s.toMemberId,
                            amount: s.amount,
                          });
                          setIsAddSettlementOpen(true);
                        }}
                        className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-xl text-xs transition-colors shadow-xs cursor-pointer"
                      >
                        Registrar Pago
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: REPORTE & MÉTRICAS */}
      {activeTab === 'report' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Reportes y Exportación de Datos
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Genera reportes visuales consolidados o descarga todos los gastos e integrantes en formato CSV.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => downloadEventCSV(eventId, event.name)}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-xl text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" /> Exportar Todo a CSV
              </button>
              <button
                onClick={() => setIsReportModalOpen(true)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-xl text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <BarChart3 className="w-4 h-4" /> Ver Informe Completo / Imprimir
              </button>
            </div>
          </div>

          {/* Report summary overview inline */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 block">Total Invertido</span>
              <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-2 block">
                {formatCurrency(totalSpent, event.currency)}
              </span>
              <span className="text-[11px] text-slate-400 mt-1 block">
                {expenses.length} gastos registrados por los miembros
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 block">Promedio Por Integrante</span>
              <span className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-2 block">
                {formatCurrency(activeMembers.length > 0 ? totalSpent / activeMembers.length : 0, event.currency)}
              </span>
              <span className="text-[11px] text-slate-400 mt-1 block">
                Calculado sobre {activeMembers.length} participantes activos
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 block">Pagos / Reembolsos Realizados</span>
              <span className="text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 mt-2 block">
                {settlements.length} pagos
              </span>
              <span className="text-[11px] text-slate-400 mt-1 block">
                Total liquidado: {formatCurrency(settlements.reduce((sum: number, s: any) => sum + s.amount, 0), event.currency)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: ACTIVIDAD & HISTORIAL DE PAGOS */}
      {activeTab === 'activity' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">Historial de Colaboración y Pagos</h3>
          <div className="space-y-3">
            {activityLogs.map((log: any) => (
              <div key={log.id} className="flex items-start gap-3 text-xs pb-3 border-b border-slate-100 dark:border-slate-800/60 last:border-0">
                <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                <div className="flex-1">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{log.user_name} </span>
                  <span className="text-slate-600 dark:text-slate-400">{log.action}</span>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0">{formatDateTime(log.created_at)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lightbox Modal for Full Image View */}
      {lightboxImage && (
        <Modal isOpen={!!lightboxImage} onClose={() => setLightboxImage(null)} title="Comprobante / Recibo Adjunto" maxWidth="xl">
          <div className="space-y-4 text-center">
            {lightboxImage.startsWith('data:image') || lightboxImage.match(/\.(jpeg|jpg|gif|png|webp|svg)$/i) ? (
              <div className="max-h-[75vh] overflow-auto rounded-xl bg-slate-950 p-2 border border-slate-800 flex items-center justify-center">
                <img src={lightboxImage} alt="Comprobante" className="max-w-full max-h-[70vh] object-contain rounded-lg shadow-2xl" />
              </div>
            ) : (
              <div className="p-8 bg-slate-900 rounded-xl text-white">
                <Paperclip className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
                <p className="text-sm font-semibold">Documento adjunto en PDF / archivo</p>
                <a
                  href={lightboxImage}
                  download="comprobante"
                  className="mt-4 inline-block px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-bold text-xs shadow-lg"
                >
                  Descargar Archivo
                </a>
              </div>
            )}
            <button
              onClick={() => setLightboxImage(null)}
              className="w-full py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-semibold rounded-xl text-xs"
            >
              Cerrar
            </button>
          </div>
        </Modal>
      )}

      {/* Modals */}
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

      {isAddSettlementOpen && (
        <AddSettlementModal
          isOpen={isAddSettlementOpen}
          onClose={() => setIsAddSettlementOpen(false)}
          eventId={eventId}
          currency={event.currency}
          members={members}
          prefillFromId={settlementPrefill.fromId}
          prefillToId={settlementPrefill.toId}
          prefillAmount={settlementPrefill.amount}
          onSettlementAdded={fetchDetail}
        />
      )}

      {isInviteModalOpen && (
        <InviteMembersModal
          isOpen={isInviteModalOpen}
          onClose={() => setIsInviteModalOpen(false)}
          eventId={eventId}
          existingMemberUserIds={existingMemberUserIds}
          onInvited={fetchDetail}
        />
      )}

      {isReportModalOpen && (
        <EventReportModal
          isOpen={isReportModalOpen}
          onClose={() => setIsReportModalOpen(false)}
          data={data}
        />
      )}
    </div>
  );
};
