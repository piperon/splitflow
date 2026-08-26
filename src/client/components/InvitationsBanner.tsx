import React, { useState } from 'react';
import { apiRequest } from '../utils/api';
import { formatDate } from '../utils/formatters';
import { Mail, Check, X, Calendar, Users, Sparkles } from 'lucide-react';

export interface PendingInvitation {
  member_id: string;
  event_id: string;
  status: string;
  invited_at: string;
  event_name: string;
  event_description: string;
  event_currency: string;
  event_date: string;
  event_image_url?: string;
  inviter_name: string;
  creator_name: string;
  accepted_members_count: number;
}

interface InvitationsBannerProps {
  invitations: PendingInvitation[];
  onInvitationHandled: (eventId?: string) => void;
}

export const InvitationsBanner: React.FC<InvitationsBannerProps> = ({
  invitations,
  onInvitationHandled,
}) => {
  const [loadingId, setLoadingId] = useState<string | null>(null);

  if (!invitations || invitations.length === 0) return null;

  const handleAccept = async (inv: PendingInvitation) => {
    setLoadingId(inv.member_id);
    try {
      await apiRequest(`/invitations/${inv.member_id}/accept`, { method: 'POST' });
      onInvitationHandled(inv.event_id);
    } catch (err: any) {
      alert(err.message || 'Error al aceptar la invitación');
    } finally {
      setLoadingId(null);
    }
  };

  const handleReject = async (inv: PendingInvitation) => {
    if (!confirm(`¿Estás seguro de declinar la invitación al evento "${inv.event_name}"?`)) return;
    setLoadingId(inv.member_id);
    try {
      await apiRequest(`/invitations/${inv.member_id}/reject`, { method: 'POST' });
      onInvitationHandled();
    } catch (err: any) {
      alert(err.message || 'Error al rechazar la invitación');
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-emerald-500/5 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-slate-900 border border-emerald-500/30 dark:border-emerald-500/20 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-sm">
            <Mail className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              Invitaciones a Eventos Pendientes
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500 text-white">
                {invitations.length}
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Has sido invitado a colaborar en los siguientes grupos de gastos compartidos
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
        {invitations.map((inv) => (
          <div
            key={inv.member_id}
            className="bg-white dark:bg-slate-900/90 rounded-xl p-3.5 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3 shadow-2xs hover:border-emerald-500/50 transition-colors"
          >
            <div className="flex items-start gap-3">
              {inv.event_image_url ? (
                <img
                  src={inv.event_image_url}
                  alt={inv.event_name}
                  className="w-14 h-14 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-800"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Sparkles className="w-6 h-6" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {inv.event_currency}
                  </span>
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> {formatDate(inv.event_date)}
                  </span>
                </div>

                <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
                  {inv.event_name}
                </h4>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                  Invitado por <span className="font-semibold text-slate-700 dark:text-slate-300">{inv.inviter_name || inv.creator_name || 'Un organizador'}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80 gap-2">
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> {inv.accepted_members_count} miembros
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={loadingId === inv.member_id}
                  onClick={() => handleReject(inv)}
                  className="px-2.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors flex items-center gap-1 disabled:opacity-50"
                >
                  <X className="w-3.5 h-3.5" /> Rechazar
                </button>

                <button
                  type="button"
                  disabled={loadingId === inv.member_id}
                  onClick={() => handleAccept(inv)}
                  className="px-3 py-1.5 text-xs font-semibold bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg transition-colors flex items-center gap-1 shadow-xs shadow-emerald-500/20 disabled:opacity-50 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> {loadingId === inv.member_id ? 'Uniendo...' : 'Aceptar'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
