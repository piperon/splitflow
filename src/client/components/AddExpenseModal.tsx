import React, { useState, useEffect } from 'react';
import { Modal } from './Modal';
import { apiRequest } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { MemberBadge } from './MemberBadge';
import { DollarSign, Tag, Calendar, UserCheck, AlertCircle, Percent, Hash, Check } from 'lucide-react';

interface Member {
  id: string;
  name: string;
  avatar_color?: string;
}

interface AddExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventId: string;
  currency: string;
  members: Member[];
  onExpenseAdded: () => void;
}

export const AddExpenseModal: React.FC<AddExpenseModalProps> = ({
  isOpen,
  onClose,
  eventId,
  currency,
  members,
  onExpenseAdded,
}) => {
  const { user } = useAuth();

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('General');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  // Find logged in user's member ID by default
  const defaultPayer = members.find(
    (m) => m.name.toLowerCase() === user?.name.toLowerCase()
  ) || members[0];

  const [payerId, setPayerId] = useState<string>(defaultPayer?.id || '');
  const [splitType, setSplitType] = useState<'equal' | 'percentage' | 'shares' | 'exact'>('equal');

  // Selected members for equal split
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>(members.map((m) => m.id));

  // Custom split inputs mapping memberId => value
  const [customSplits, setCustomSplits] = useState<Record<string, string>>({});

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const categories = ['General', 'Comida', 'Transporte', 'Alojamiento', 'Entretenimiento', 'Servicios', 'Compras'];

  useEffect(() => {
    if (members.length > 0 && !payerId) {
      setPayerId(defaultPayer?.id || members[0].id);
      setSelectedMemberIds(members.map((m) => m.id));
    }
  }, [members]);

  const toggleMemberSelection = (mId: string) => {
    if (selectedMemberIds.includes(mId)) {
      if (selectedMemberIds.length === 1) return; // Must have at least 1
      setSelectedMemberIds(selectedMemberIds.filter((id) => id !== mId));
    } else {
      setSelectedMemberIds([...selectedMemberIds, mId]);
    }
  };

  const handleCustomSplitChange = (mId: string, val: string) => {
    setCustomSplits((prev) => ({ ...prev, [mId]: val }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      setError('Por favor ingresa un monto válido mayor a 0');
      return;
    }

    if (!payerId) {
      setError('Selecciona quién pagó');
      return;
    }

    let payloadSplits: any[] = [];

    if (splitType === 'equal') {
      payloadSplits = selectedMemberIds.map((mId) => ({ memberId: mId }));
    } else if (splitType === 'percentage') {
      const sumPct = members.reduce((sum, m) => sum + (parseFloat(customSplits[m.id]) || 0), 0);
      if (Math.abs(sumPct - 100) > 0.1) {
        setError(`La suma de porcentajes debe ser 100% (Suma actual: ${sumPct.toFixed(1)}%)`);
        return;
      }
      payloadSplits = members.map((m) => ({
        memberId: m.id,
        percentage: parseFloat(customSplits[m.id]) || 0,
      }));
    } else if (splitType === 'shares') {
      const sumShares = members.reduce((sum, m) => sum + (parseFloat(customSplits[m.id]) || 0), 0);
      if (sumShares <= 0) {
        setError('La suma total de partes debe ser mayor a 0');
        return;
      }
      payloadSplits = members.map((m) => ({
        memberId: m.id,
        shares: parseFloat(customSplits[m.id]) || 0,
      }));
    } else if (splitType === 'exact') {
      const sumExact = members.reduce((sum, m) => sum + (parseFloat(customSplits[m.id]) || 0), 0);
      if (Math.abs(sumExact - numericAmount) > 0.05) {
        setError(`La suma de montos exactos ($${sumExact.toFixed(2)}) debe coincidir con el total ($${numericAmount.toFixed(2)})`);
        return;
      }
      payloadSplits = members.map((m) => ({
        memberId: m.id,
        amount: parseFloat(customSplits[m.id]) || 0,
      }));
    }

    setLoading(true);
    try {
      await apiRequest(`/events/${eventId}/expenses`, {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          amount: numericAmount,
          category,
          date,
          payerId,
          splitType,
          splits: payloadSplits,
        }),
      });

      onExpenseAdded();
      onClose();
      // Reset
      setTitle('');
      setAmount('');
    } catch (err: any) {
      setError(err.message || 'Error al agregar el gasto');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Añadir Nuevo Gasto" maxWidth="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg text-rose-700 dark:text-rose-300 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Title & Amount */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Descripción del Gasto *
            </label>
            <div className="relative">
              <Tag className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                required
                placeholder="Ej. Cena en restaurante, Uber al hotel, Entradas"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Monto ({currency}) *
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
        </div>

        {/* Category & Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Categoría
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Fecha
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

        {/* Payer Selection */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
            ¿Quién Pagó?
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {members.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPayerId(m.id)}
                className={`flex items-center gap-2 p-2 rounded-lg border text-left text-xs transition-all ${
                  payerId === m.id
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100 font-semibold ring-1 ring-emerald-500'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                }`}
              >
                <MemberBadge name={m.name} color={m.avatar_color} size="sm" showName={false} />
                <span className="truncate">{m.name}</span>
                {payerId === m.id && <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 ml-auto shrink-0" />}
              </button>
            ))}
          </div>
        </div>

        {/* Split Method Tabs */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
            Método de División
          </label>
          <div className="flex rounded-lg p-1 bg-slate-100 dark:bg-slate-800 text-xs font-medium mb-3">
            <button
              type="button"
              onClick={() => setSplitType('equal')}
              className={`flex-1 py-1.5 rounded-md transition-all ${
                splitType === 'equal'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Equitativo
            </button>
            <button
              type="button"
              onClick={() => setSplitType('percentage')}
              className={`flex-1 py-1.5 rounded-md transition-all ${
                splitType === 'percentage'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Porcentaje (%)
            </button>
            <button
              type="button"
              onClick={() => setSplitType('shares')}
              className={`flex-1 py-1.5 rounded-md transition-all ${
                splitType === 'shares'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Por Partes
            </button>
            <button
              type="button"
              onClick={() => setSplitType('exact')}
              className={`flex-1 py-1.5 rounded-md transition-all ${
                splitType === 'exact'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Montos Exactos
            </button>
          </div>

          {/* Split options body */}
          {splitType === 'equal' && (
            <div className="space-y-2">
              <span className="text-xs text-slate-500 block">Selecciona entre quiénes se dividirá el gasto por igual:</span>
              <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                {members.map((m) => {
                  const isSelected = selectedMemberIds.includes(m.id);
                  const perPersonAmt = amount && parseFloat(amount) > 0 && selectedMemberIds.length > 0
                    ? (parseFloat(amount) / selectedMemberIds.length).toFixed(2)
                    : '0.00';
                  return (
                    <div
                      key={m.id}
                      onClick={() => toggleMemberSelection(m.id)}
                      className={`flex items-center justify-between p-2 rounded-lg cursor-pointer border transition-colors ${
                        isSelected
                          ? 'bg-slate-50 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700'
                          : 'opacity-50 border-transparent hover:opacity-80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}} // Handled by div click
                          className="rounded text-emerald-500 focus:ring-emerald-500"
                        />
                        <MemberBadge name={m.name} color={m.avatar_color} size="sm" />
                      </div>
                      {isSelected && (
                        <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                          ${perPersonAmt}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {splitType === 'percentage' && (
            <div className="space-y-2">
              <span className="text-xs text-slate-500 block">Asigna el porcentaje correspondiente a cada integrante:</span>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-3">
                    <MemberBadge name={m.name} color={m.avatar_color} size="sm" />
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="1"
                        min="0"
                        max="100"
                        placeholder="0"
                        value={customSplits[m.id] || ''}
                        onChange={(e) => handleCustomSplitChange(m.id, e.target.value)}
                        className="w-20 px-2 py-1 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded text-right text-xs font-mono text-slate-900 dark:text-white"
                      />
                      <span className="text-xs font-bold text-slate-400">%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {splitType === 'shares' && (
            <div className="space-y-2">
              <span className="text-xs text-slate-500 block">Ingresa las partes (ej. 1 parte, 2 partes) de cada persona:</span>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-3">
                    <MemberBadge name={m.name} color={m.avatar_color} size="sm" />
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="1"
                        min="0"
                        placeholder="1"
                        value={customSplits[m.id] || ''}
                        onChange={(e) => handleCustomSplitChange(m.id, e.target.value)}
                        className="w-20 px-2 py-1 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded text-right text-xs font-mono text-slate-900 dark:text-white"
                      />
                      <span className="text-xs text-slate-400">partes</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {splitType === 'exact' && (
            <div className="space-y-2">
              <span className="text-xs text-slate-500 block">Escribe el monto exacto asignado a cada integrante:</span>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-3">
                    <MemberBadge name={m.name} color={m.avatar_color} size="sm" />
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-slate-400">$</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={customSplits[m.id] || ''}
                        onChange={(e) => handleCustomSplitChange(m.id, e.target.value)}
                        className="w-24 px-2 py-1 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded text-right text-xs font-mono font-semibold text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="pt-3">
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-lg text-sm transition-colors shadow-sm disabled:opacity-50"
          >
            {loading ? 'Guardando Gasto...' : 'Registrar Gasto'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
