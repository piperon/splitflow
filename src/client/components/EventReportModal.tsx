import React from 'react';
import { Modal } from './Modal';
import { MemberBadge } from './MemberBadge';
import { formatCurrency, formatDate } from '../utils/formatters';
import { downloadEventCSV } from '../utils/csvExporter';
import { CATEGORIES } from './AddExpenseModal';
import {
  Download,
  Printer,
  Calendar,
  DollarSign,
  TrendingUp,
  Receipt,
  Users,
  Scale,
  Sparkles,
  ArrowRight,
  PieChart,
  Store,
} from 'lucide-react';

interface EventReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: any;
}

export const EventReportModal: React.FC<EventReportModalProps> = ({
  isOpen,
  onClose,
  data,
}) => {
  if (!data || !data.event) return null;

  const { event, members, expenses, settlements, balanceSummary } = data;
  const { memberBalances, suggestedSettlements, totalSpent } = balanceSummary;
  const activeMembers = members.filter((m: any) => !m.status || m.status === 'accepted');

  // Compute category breakdown
  const categoryMap: Record<string, { total: number; count: number }> = {};
  for (const exp of expenses) {
    const cat = exp.category || 'General';
    if (!categoryMap[cat]) categoryMap[cat] = { total: 0, count: 0 };
    categoryMap[cat].total += exp.amount;
    categoryMap[cat].count += 1;
  }

  const categoryBreakdown = Object.keys(categoryMap)
    .map((cat) => {
      const catDef = CATEGORIES.find((c) => c.id === cat) || CATEGORIES[5];
      return {
        id: cat,
        label: cat,
        icon: catDef.icon,
        color: catDef.color,
        total: categoryMap[cat].total,
        count: categoryMap[cat].count,
        percentage: totalSpent > 0 ? Math.round((categoryMap[cat].total / totalSpent) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.total - a.total);

  const avgPerPerson = activeMembers.length > 0 ? totalSpent / activeMembers.length : 0;

  const handlePrint = () => {
    window.print();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Informe Financiero: ${event.name}`} maxWidth="2xl">
      <div className="space-y-6 text-slate-900 dark:text-slate-100 print:text-black">
        {/* Action Header Bar (Hidden in Print) */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-100 dark:bg-slate-800/80 rounded-2xl print:hidden">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Exportación y Reportes
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadEventCSV(event.id, event.name)}
              className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Descargar CSV
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Imprimir / PDF
            </button>
          </div>
        </div>

        {/* Report Document Content */}
        <div className="space-y-6">
          {/* Header Info */}
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-emerald-600 dark:text-emerald-400 block">
                  Reporte de Gastos y Liquidaciones
                </span>
                <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                  {event.name}
                </h2>
                {event.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xl">
                    {event.description}
                  </p>
                )}
              </div>
              <div className="text-right">
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 inline-block mb-1">
                  {event.currency}
                </span>
                <div className="text-[11px] text-slate-400 flex items-center justify-end gap-1">
                  <Calendar className="w-3 h-3" /> {formatDate(event.date)}
                </div>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  Organizador: {event.creator_name || 'Pipe (Admin)'}
                </span>
              </div>
            </div>
          </div>

          {/* Key Metrics Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-50 dark:bg-slate-950/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Gasto Total</span>
              <span className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-1 block">
                {formatCurrency(totalSpent, event.currency)}
              </span>
            </div>

            <div className="bg-slate-50 dark:bg-slate-950/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Promedio / Miembro</span>
              <span className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 block">
                {formatCurrency(avgPerPerson, event.currency)}
              </span>
            </div>

            <div className="bg-slate-50 dark:bg-slate-950/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Gastos Registrados</span>
              <span className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-1 block">
                {expenses.length} cuentas
              </span>
            </div>

            <div className="bg-slate-50 dark:bg-slate-950/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Participantes</span>
              <span className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-1 block">
                {activeMembers.length} activos
              </span>
            </div>
          </div>

          {/* Category Breakdown */}
          {categoryBreakdown.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <PieChart className="w-4 h-4 text-emerald-500" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Desglose por Categorías
                </h3>
              </div>

              <div className="space-y-2">
                {categoryBreakdown.map((cat) => {
                  const Icon = cat.icon;
                  return (
                    <div key={cat.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-medium">
                        <span className="flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
                          <span className={`w-2 h-2 rounded-full ${cat.color}`} />
                          {cat.label} ({cat.count})
                        </span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {formatCurrency(cat.total, event.currency)}{' '}
                          <span className="text-slate-400 font-normal">({cat.percentage}%)</span>
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${cat.color}`}
                          style={{ width: `${Math.min(100, Math.max(0, cat.percentage))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Participant Balances Table */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-emerald-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Resumen por Participante
              </h3>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3.5 py-2.5">Participante</th>
                    <th className="px-3.5 py-2.5 text-right">Pagó</th>
                    <th className="px-3.5 py-2.5 text-right">Le correspondió</th>
                    <th className="px-3.5 py-2.5 text-right">Balance Neto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {memberBalances.map((b: any) => {
                    const mObj = members.find((m: any) => m.id === b.memberId);
                    return (
                      <tr key={b.memberId}>
                        <td className="px-3.5 py-2.5">
                          <div className="flex items-center gap-2">
                            <MemberBadge name={b.memberName} color={b.avatarColor} size="sm" showName={false} />
                            <div>
                              <span className="font-semibold text-slate-900 dark:text-white block">
                                {b.memberName}
                              </span>
                              {mObj?.status === 'pending' && (
                                <span className="text-[10px] text-amber-500 font-medium">(Invitación pendiente)</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono font-medium text-slate-700 dark:text-slate-300">
                          {formatCurrency(b.totalPaid, event.currency)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono font-medium text-slate-700 dark:text-slate-300">
                          {formatCurrency(b.totalOwed, event.currency)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono font-bold">
                          <span
                            className={`px-2 py-0.5 rounded-md ${
                              b.netBalance > 0
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                : b.netBalance < 0
                                ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                : 'text-slate-500'
                            }`}
                          >
                            {b.netBalance > 0 ? '+' : ''}
                            {formatCurrency(b.netBalance, event.currency)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* MinFlow Suggested Settlements */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Plan de Liquidación Final (MinFlow)
              </h3>
            </div>

            {suggestedSettlements.length === 0 ? (
              <div className="p-4 bg-emerald-50/60 dark:bg-emerald-950/30 rounded-xl border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 font-medium text-center">
                ✨ ¡Cuentas totalmente cuadradas! No hay deudas pendientes por liquidar.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {suggestedSettlements.map((s: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <span className="text-rose-600 dark:text-rose-400">{s.fromMemberName}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="text-emerald-600 dark:text-emerald-400">{s.toMemberName}</span>
                    </div>

                    <span className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                      {formatCurrency(s.amount, event.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Expenses Detailed Table */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-emerald-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Detalle Cronológico de Gastos ({expenses.length})
              </h3>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800 sticky top-0">
                  <tr>
                    <th className="px-3.5 py-2.5">Fecha</th>
                    <th className="px-3.5 py-2.5">Concepto</th>
                    <th className="px-3.5 py-2.5">Categoría</th>
                    <th className="px-3.5 py-2.5">Pagado por</th>
                    <th className="px-3.5 py-2.5 text-right">Monto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {expenses.map((exp: any) => (
                    <tr key={exp.id}>
                      <td className="px-3.5 py-2 text-slate-400 whitespace-nowrap">
                        {formatDate(exp.date)}
                      </td>
                      <td className="px-3.5 py-2">
                        <span className="font-semibold text-slate-900 dark:text-white block">
                          {exp.title}
                        </span>
                        {exp.location_store && (
                          <span className="text-[10px] text-slate-400 flex items-center gap-1">
                            <Store className="w-2.5 h-2.5" /> {exp.location_store}
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {exp.category || 'General'}
                        </span>
                      </td>
                      <td className="px-3.5 py-2 text-slate-700 dark:text-slate-300 font-medium">
                        {exp.payer_name}
                      </td>
                      <td className="px-3.5 py-2 text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatCurrency(exp.amount, exp.currency)}
                      </td>
                    </tr>
                  ))}
                  {expenses.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center py-6 text-slate-400">
                        No hay gastos registrados en este evento.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="pt-3 flex justify-end gap-2 border-t border-slate-200 dark:border-slate-800 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold rounded-xl text-xs transition-colors"
          >
            Cerrar Reporte
          </button>
        </div>
      </div>
    </Modal>
  );
};
