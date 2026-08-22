import React, { useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate } from '../utils/formatters';
import { MemberBadge } from '../components/MemberBadge';
import { AddEventModal } from '../components/AddEventModal';
import { Plus, Calendar, Users, DollarSign, ArrowUpRight, ArrowDownLeft, ChevronRight, Sparkles, Trash2, Image as ImageIcon } from 'lucide-react';

interface EventSummary {
  id: string;
  name: string;
  description: string;
  currency: string;
  date: string;
  image_url?: string;
  creator_name: string;
  member_count: number;
  total_expenses: number;
  members: { id: string; name: string; avatar_color?: string }[];
  userBalance: number;
}

interface DashboardProps {
  onSelectEvent: (eventId: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onSelectEvent }) => {
  const { user } = useAuth();
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddEventOpen, setIsAddEventOpen] = useState(false);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      const data = await apiRequest<EventSummary[]>('/events');
      setEvents(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const handleDeleteEvent = async (e: React.MouseEvent, event: EventSummary) => {
    e.stopPropagation();
    if (!confirm(`¿Estás seguro de eliminar el evento "${event.name}"? Esta acción borrará todos sus gastos.`)) return;

    try {
      await apiRequest(`/events/${event.id}`, { method: 'DELETE' });
      fetchEvents();
    } catch (err: any) {
      alert(err.message || 'Error al eliminar el evento');
    }
  };

  // Compute global balance statistics across events
  const totalYouAreOwed = events
    .filter((e) => e.userBalance > 0)
    .reduce((sum, e) => sum + e.userBalance, 0);

  const totalYouOwe = events
    .filter((e) => e.userBalance < 0)
    .reduce((sum, e) => sum + Math.abs(e.userBalance), 0);

  const netGlobalBalance = totalYouAreOwed - totalYouOwe;

  return (
    <div className="space-y-8 pb-12">
      {/* Top Banner / Global Balances */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Net Balance Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Balance General
            </span>
            <Sparkles className="w-5 h-5 text-emerald-500" />
          </div>
          <div className="mt-3">
            <span
              className={`text-3xl font-bold font-mono ${
                netGlobalBalance > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : netGlobalBalance < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {formatCurrency(netGlobalBalance, 'USD')}
            </span>
          </div>
          <span className="text-xs text-slate-500 mt-1 block">Suma global de todos los eventos</span>
        </div>

        {/* You are owed Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Te Deben (A Favor)
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-3xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
              +{formatCurrency(totalYouAreOwed, 'USD')}
            </span>
          </div>
          <span className="text-xs text-slate-500 mt-1 block">Pagos pendientes a tu favor</span>
        </div>

        {/* You owe Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Debes (Por Pagar)
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-3xl font-bold font-mono text-rose-600 dark:text-rose-400">
              -{formatCurrency(totalYouOwe, 'USD')}
            </span>
          </div>
          <span className="text-xs text-slate-500 mt-1 block">Tus deudas a saldar</span>
        </div>
      </div>

      {/* Header section for Trips list */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Eventos & Viajes Activos</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Gestiona tus grupos compartidos, gastos y saldos simplificados
          </p>
        </div>

        <button
          onClick={() => setIsAddEventOpen(true)}
          className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-emerald-500/20 transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Nuevo Evento
        </button>
      </div>

      {/* Events List Grid */}
      {loading ? (
        <div className="text-center py-12 text-slate-400">Cargando eventos...</div>
      ) : events.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-8">
          <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-500 flex items-center justify-center mx-auto mb-3">
            <DollarSign className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">Aún no hay eventos</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
            Crea tu primer evento para comenzar a añadir gastos con tus amigos y calcular quién le debe a quién.
          </p>
          <button
            onClick={() => setIsAddEventOpen(true)}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-medium text-xs rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" /> Crear Evento
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((event) => (
            <div
              key={event.id}
              onClick={() => onSelectEvent(event.id)}
              className="group relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500/80 overflow-hidden shadow-xs hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between"
            >
              {/* Event Header Image if present */}
              {event.image_url ? (
                <div className="h-36 w-full relative overflow-hidden bg-slate-900">
                  <img src={event.image_url} alt={event.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-black/60 backdrop-blur-md text-white border border-white/20">
                      {event.currency}
                    </span>

                    {user?.role === 'admin' && (
                      <button
                        onClick={(e) => handleDeleteEvent(e, event)}
                        className="p-1.5 bg-rose-600/80 hover:bg-rose-600 text-white rounded-lg transition-colors shadow-md backdrop-blur-sm"
                        title="Borrar Evento (Admin)"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="absolute bottom-3 left-3 right-3">
                    <span className="text-[11px] text-white/80 flex items-center gap-1 font-medium">
                      <Calendar className="w-3 h-3 text-emerald-400" /> {formatDate(event.date)}
                    </span>
                  </div>
                </div>
              ) : null}

              <div className="p-6">
                {!event.image_url && (
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {event.currency}
                    </span>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 text-xs text-slate-400">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{formatDate(event.date)}</span>
                      </div>

                      {user?.role === 'admin' && (
                        <button
                          onClick={(e) => handleDeleteEvent(e, event)}
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-md transition-colors"
                          title="Borrar Evento (Admin)"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors line-clamp-1">
                  {event.name}
                </h3>
                {event.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                    {event.description}
                  </p>
                )}

                {/* Member avatars */}
                <div className="mt-4 flex items-center justify-between border-t border-b border-slate-100 dark:border-slate-800 py-3">
                  <div className="flex -space-x-2 overflow-hidden">
                    {event.members.slice(0, 5).map((m) => (
                      <MemberBadge key={m.id} name={m.name} color={m.avatar_color} size="sm" showName={false} />
                    ))}
                    {event.members.length > 5 && (
                      <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-bold flex items-center justify-center border-2 border-white dark:border-slate-900">
                        +{event.members.length - 5}
                      </div>
                    )}
                  </div>
                  <span className="text-xs text-slate-500 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> {event.member_count} miembros
                  </span>
                </div>

                {/* Bottom total & status */}
                <div className="mt-4 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Gastado</span>
                    <span className="text-sm font-bold font-mono text-slate-800 dark:text-slate-200">
                      {formatCurrency(event.total_expenses, event.currency)}
                    </span>
                  </div>

                  {event.userBalance !== 0 && (
                    <div className="text-right">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Tu Balance</span>
                      <span
                        className={`text-xs font-bold font-mono px-2 py-0.5 rounded-md ${
                          event.userBalance > 0
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {event.userBalance > 0 ? '+' : ''}
                        {formatCurrency(event.userBalance, event.currency)}
                      </span>
                    </div>
                  )}

                  <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Event Modal */}
      {isAddEventOpen && (
        <AddEventModal
          isOpen={isAddEventOpen}
          onClose={() => setIsAddEventOpen(false)}
          onEventCreated={fetchEvents}
        />
      )}
    </div>
  );
};
