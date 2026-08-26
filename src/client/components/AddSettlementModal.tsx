import React, { useState, useEffect } from 'react';
import { Modal } from './Modal';
import { apiRequest } from '../utils/api';
import { MemberBadge } from './MemberBadge';
import { DollarSign, ArrowRight, Calendar, AlertCircle } from 'lucide-react';

interface Member {
  id: string;
  name: string;
  avatar_color?: string;
  status?: string;
}

interface AddSettlementModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventId: string;
  currency: string;
  members: Member[];
  initialFromId?: string;
  initialToId?: string;
  initialAmount?: number;
  prefillFromId?: string;
  prefillToId?: string;
  prefillAmount?: number;
  onSettlementAdded: () => void;
}

export const AddSettlementModal: React.FC<AddSettlementModalProps> = ({
  isOpen,
  onClose,
  eventId,
  currency,
  members,
  initialFromId,
  initialToId,
  initialAmount,
  prefillFromId,
  prefillToId,
  prefillAmount,
  onSettlementAdded,
}) => {
  const activeMembers = members.filter((m) => !m.status || m.status === 'accepted');
  const startFromId = prefillFromId || initialFromId || (activeMembers[0]?.id || '');
  const startToId = prefillToId || initialToId || (activeMembers[1]?.id || '');
  const startAmount = (prefillAmount !== undefined ? prefillAmount : initialAmount)?.toString() || '';

  const [fromMemberId, setFromMemberId] = useState(startFromId);
  const [toMemberId, setToMemberId] = useState(startToId);
  const [amount, setAmount] = useState(startAmount);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fId = prefillFromId || initialFromId;
    const tId = prefillToId || initialToId;
    const amt = prefillAmount !== undefined ? prefillAmount : initialAmount;

    if (fId) setFromMemberId(fId);
    if (tId) setToMemberId(tId);
    if (amt !== undefined) setAmount(amt.toString());
  }, [initialFromId, initialToId, initialAmount, prefillFromId, prefillToId, prefillAmount]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fromMemberId || !toMemberId) {
      setError('Selecciona quién realiza y quién recibe el pago');
      return;
    }

    if (fromMemberId === toMemberId) {
      setError('El pagador y receptor deben ser diferentes');
      return;
    }

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('El monto debe ser un número mayor a 0');
      return;
    }

    setLoading(true);
    try {
      await apiRequest(`/events/${eventId}/settlements`, {
        method: 'POST',
        body: JSON.stringify({
          fromMemberId,
          toMemberId,
          amount: numAmount,
          date,
          notes: notes.trim(),
        }),
      });

      onSettlementAdded();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error al registrar el pago');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Registrar Pago / Reembolso" maxWidth="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg text-rose-700 dark:text-rose-300 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Transfer flow preview */}
        <div className="p-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg flex items-center justify-between gap-2">
          <div className="text-center flex-1">
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Deudor (Paga)</span>
            <select
              value={fromMemberId}
              onChange={(e) => setFromMemberId(e.target.value)}
              className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-xs font-semibold text-slate-900 dark:text-white"
            >
              {activeMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-center pt-4">
            <ArrowRight className="w-5 h-5 text-emerald-500 shrink-0" />
          </div>

          <div className="text-center flex-1">
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Acreedor (Recibe)</span>
            <select
              value={toMemberId}
              onChange={(e) => setToMemberId(e.target.value)}
              className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-xs font-semibold text-slate-900 dark:text-white"
            >
              {activeMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Amount & Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Monto Transferido ({currency}) *
            </label>
            <div className="relative">
              <DollarSign className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Fecha del Pago
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
            Notas / Método de pago (Ej. Transferencia Nequi, Bizum, Efectivo)
          </label>
          <input
            type="text"
            placeholder="Ej. Transferencia bancaria #1234"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
          />
        </div>

        <div className="pt-3">
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-lg text-sm transition-colors shadow-sm disabled:opacity-50"
          >
            {loading ? 'Registrando...' : 'Confirmar Pago Directo'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
