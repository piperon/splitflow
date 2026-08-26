import React, { useState } from 'react';
import { Modal } from './Modal';
import { apiRequest } from '../utils/api';
import { compressImageFile } from '../utils/imageCompressor';
import {
  Calendar,
  DollarSign,
  Tag,
  User,
  Users,
  Camera,
  Paperclip,
  Trash2,
  Store,
  Hotel,
  Utensils,
  Car,
  Ticket,
  ShoppingBag,
  HelpCircle,
} from 'lucide-react';

interface Member {
  id: string;
  name: string;
  avatar_color?: string;
  status?: string;
}

interface AddExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventId: string;
  currency: string;
  members: Member[];
  onExpenseAdded: () => void;
}

export const CATEGORIES = [
  { id: 'Comida & Bebida', label: 'Comida & Bebida', storeLabel: 'Nombre del Restaurante / Bar / Cafetería', placeholder: 'Ej. La Vicenta, Starbucks, Bar El Sol', icon: Utensils, color: 'bg-amber-500' },
  { id: 'Alojamiento', label: 'Alojamiento', storeLabel: 'Nombre del Hotel / Airbnb / Hospedaje', placeholder: 'Ej. Hotel Riu, Airbnb Tulum', icon: Hotel, color: 'bg-blue-500' },
  { id: 'Transporte', label: 'Transporte', storeLabel: 'Compañía / Estación / Proveedor', placeholder: 'Ej. Uber, Aeroméxico, Pemex', icon: Car, color: 'bg-indigo-500' },
  { id: 'Actividades & Ocio', label: 'Actividades & Ocio', storeLabel: 'Lugar / Atracción / Proveedor', placeholder: 'Ej. Parque Xcaret, Cineápolis', icon: Ticket, color: 'bg-purple-500' },
  { id: 'Compras', label: 'Compras & Super', storeLabel: 'Tienda / Supermercado', placeholder: 'Ej. Walmart, Costco, ZARA', icon: ShoppingBag, color: 'bg-emerald-500' },
  { id: 'Otros', label: 'Otros', storeLabel: 'Sitio / Comercio / Establecimiento', placeholder: 'Ej. Farmacia, Kiosko', icon: HelpCircle, color: 'bg-slate-500' },
];

export const AddExpenseModal: React.FC<AddExpenseModalProps> = ({
  isOpen,
  onClose,
  eventId,
  currency,
  members,
  onExpenseAdded,
}) => {
  const activeMembers = members.filter((m) => !m.status || m.status === 'accepted');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Comida & Bebida');
  const [locationStore, setLocationStore] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [payerId, setPayerId] = useState(activeMembers[0]?.id || members[0]?.id || '');
  const [splitType, setSplitType] = useState<'equal' | 'percentage' | 'shares' | 'exact'>('equal');

  // Split state per member
  const [selectedEqualMembers, setSelectedEqualMembers] = useState<string[]>(activeMembers.map((m) => m.id));
  const [percentages, setPercentages] = useState<{ [memberId: string]: string }>({});
  const [shares, setShares] = useState<{ [memberId: string]: string }>({});
  const [exactAmounts, setExactAmounts] = useState<{ [memberId: string]: string }>({});

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [compressing, setCompressing] = useState(false);

  const selectedCategoryObj = CATEGORIES.find((c) => c.id === category) || CATEGORIES[5];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      setError('El archivo adjunto debe ser de máximo 15MB.');
      return;
    }

    setCompressing(true);
    try {
      const compressedData = await compressImageFile(file);
      setAttachmentUrl(compressedData);
      setError('');
    } catch (err: any) {
      setError('Error al procesar la imagen adjunta.');
    } finally {
      setCompressing(false);
    }
  };

  const handleToggleEqualMember = (mId: string) => {
    if (selectedEqualMembers.includes(mId)) {
      if (selectedEqualMembers.length > 1) {
        setSelectedEqualMembers(selectedEqualMembers.filter((id) => id !== mId));
      }
    } else {
      setSelectedEqualMembers([...selectedEqualMembers, mId]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('El título del gasto es requerido');
      return;
    }

    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      setError('Ingresa un monto válido mayor a cero');
      return;
    }

    if (!payerId) {
      setError('Selecciona quién pagó el gasto');
      return;
    }

    let splitPayload: any[] = [];

    if (splitType === 'equal') {
      splitPayload = selectedEqualMembers.map((mId) => ({ memberId: mId }));
    } else if (splitType === 'percentage') {
      splitPayload = activeMembers.map((m) => ({
        memberId: m.id,
        percentage: parseFloat(percentages[m.id] || '0') || 0,
      }));
    } else if (splitType === 'shares') {
      splitPayload = activeMembers.map((m) => ({
        memberId: m.id,
        shares: parseFloat(shares[m.id] || '0') || 0,
      }));
    } else if (splitType === 'exact') {
      splitPayload = activeMembers.map((m) => ({
        memberId: m.id,
        amount: parseFloat(exactAmounts[m.id] || '0') || 0,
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
          locationStore: locationStore.trim(),
          attachmentUrl: attachmentUrl || null,
          date,
          payerId,
          splitType,
          splits: splitPayload,
        }),
      });

      onExpenseAdded();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error al registrar el gasto');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Añadir Nuevo Gasto" maxWidth="lg">
      <form onSubmit={handleSubmit} className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
        {error && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg text-rose-700 dark:text-rose-300 text-sm">
            {error}
          </div>
        )}

        {/* Title & Amount */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Título del Gasto *
            </label>
            <div className="relative">
              <Tag className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                required
                placeholder="Ej. Almuerzo mariscos, Boletos de avión"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Monto Total ({currency}) *
            </label>
            <div className="relative">
              <DollarSign className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="number"
                step="0.01"
                required
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm font-bold text-emerald-600 dark:text-emerald-400 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Category Selection */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
            Categoría del Gasto
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isSelected = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-all ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className={`p-1.5 rounded-lg text-white ${cat.color}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs truncate">{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Location / Store Field depending on Category */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
            {selectedCategoryObj.storeLabel} (Opcional)
          </label>
          <div className="relative">
            <Store className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              placeholder={selectedCategoryObj.placeholder}
              value={locationStore}
              onChange={(e) => setLocationStore(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Attachment: Camera, Photo, or File upload */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
            Adjuntar Comprobante / Recibo (Cámara o Archivo)
          </label>

          {compressing ? (
            <div className="p-3 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-900 text-center text-xs text-slate-500 animate-pulse">
              Optimizando foto/recibo...
            </div>
          ) : attachmentUrl ? (
            <div className="relative rounded-xl border border-slate-200 dark:border-slate-800 p-2 bg-slate-50 dark:bg-slate-900 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 overflow-hidden">
                {attachmentUrl.startsWith('data:image') ? (
                  <img src={attachmentUrl} alt="Recibo" className="w-12 h-12 object-cover rounded-lg shrink-0 border border-slate-300 dark:border-slate-700" />
                ) : (
                  <div className="w-12 h-12 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center shrink-0">
                    <Paperclip className="w-5 h-5" />
                  </div>
                )}
                <div className="truncate">
                  <span className="text-xs font-semibold block text-slate-800 dark:text-slate-200">Archivo Adjunto Listo</span>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">Comprobante procesado</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAttachmentUrl('')}
                className="p-1.5 bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 hover:bg-rose-200 rounded-lg transition-colors"
                title="Eliminar adjunto"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-center gap-2 p-2.5 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl hover:border-emerald-500 cursor-pointer bg-slate-50 dark:bg-slate-900/50 transition-colors text-xs font-medium text-slate-700 dark:text-slate-300">
                <Camera className="w-4 h-4 text-emerald-500" />
                <span>Tomar Foto / Cámara</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <label className="flex items-center justify-center gap-2 p-2.5 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl hover:border-emerald-500 cursor-pointer bg-slate-50 dark:bg-slate-900/50 transition-colors text-xs font-medium text-slate-700 dark:text-slate-300">
                <Paperclip className="w-4 h-4 text-teal-500" />
                <span>Seleccionar Archivo</span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          )}
        </div>

        {/* Payer & Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              ¿Quién Pagó el Gasto? *
            </label>
            <div className="relative">
              <User className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <select
                value={payerId}
                onChange={(e) => setPayerId(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                {activeMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Fecha del Gasto
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Split Mode Selector */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
            Método de División
          </label>
          <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-medium">
            <button
              type="button"
              onClick={() => setSplitType('equal')}
              className={`py-1.5 rounded-lg transition-colors ${
                splitType === 'equal'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Equitativo
            </button>

            <button
              type="button"
              onClick={() => setSplitType('percentage')}
              className={`py-1.5 rounded-lg transition-colors ${
                splitType === 'percentage'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Porcentaje
            </button>

            <button
              type="button"
              onClick={() => setSplitType('shares')}
              className={`py-1.5 rounded-lg transition-colors ${
                splitType === 'shares'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Partes
            </button>

            <button
              type="button"
              onClick={() => setSplitType('exact')}
              className={`py-1.5 rounded-lg transition-colors ${
                splitType === 'exact'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Montos
            </button>
          </div>
        </div>

        {/* Split Details Container */}
        <div className="bg-slate-50 dark:bg-slate-950/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
          {splitType === 'equal' && (
            <div>
              <p className="text-slate-500 dark:text-slate-400 mb-2">
                Selecciona quiénes participan en este gasto (división en partes iguales):
              </p>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {activeMembers.map((m) => {
                  const checked = selectedEqualMembers.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      onClick={() => handleToggleEqualMember(m.id)}
                      className={`flex items-center justify-between p-2 rounded-lg cursor-pointer border transition-colors ${
                        checked
                          ? 'border-emerald-500/50 bg-emerald-50/50 dark:bg-emerald-950/30 text-slate-900 dark:text-slate-100'
                          : 'border-slate-200 dark:border-slate-800 text-slate-400'
                      }`}
                    >
                      <span className="font-medium">{m.name}</span>
                      <span className="font-bold">
                        {checked
                          ? `$${(
                              (parseFloat(amount) || 0) / selectedEqualMembers.length
                            ).toFixed(2)}`
                          : '$0.00'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {splitType === 'percentage' && (
            <div className="space-y-2">
              <p className="text-slate-500 dark:text-slate-400">
                Ingresa el porcentaje % asignado a cada participante (Debe sumar 100%):
              </p>
              {activeMembers.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3">
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{m.name}</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      placeholder="0"
                      value={percentages[m.id] || ''}
                      onChange={(e) =>
                        setPercentages({ ...percentages, [m.id]: e.target.value })
                      }
                      className="w-20 p-1.5 border border-slate-300 dark:border-slate-700 rounded-lg text-right font-medium bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                    <span className="text-slate-400 font-bold">%</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {splitType === 'shares' && (
            <div className="space-y-2">
              <p className="text-slate-500 dark:text-slate-400">
                Ingresa la cantidad de partes por miembro (Ej. 1 parte, 2 partes):
              </p>
              {activeMembers.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3">
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{m.name}</span>
                  <input
                    type="number"
                    placeholder="1"
                    value={shares[m.id] || ''}
                    onChange={(e) => setShares({ ...shares, [m.id]: e.target.value })}
                    className="w-20 p-1.5 border border-slate-300 dark:border-slate-700 rounded-lg text-right font-medium bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>
              ))}
            </div>
          )}

          {splitType === 'exact' && (
            <div className="space-y-2">
              <p className="text-slate-500 dark:text-slate-400">
                Ingresa el monto exacto asignado a cada participante:
              </p>
              {activeMembers.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3">
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{m.name}</span>
                  <div className="flex items-center gap-1">
                    <span className="text-slate-400 font-bold">$</span>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={exactAmounts[m.id] || ''}
                      onChange={(e) =>
                        setExactAmounts({ ...exactAmounts, [m.id]: e.target.value })
                      }
                      className="w-24 p-1.5 border border-slate-300 dark:border-slate-700 rounded-lg text-right font-medium bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {members.some((m) => m.status === 'pending') && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400 pt-1 border-t border-slate-200 dark:border-slate-800">
              ℹ️ Los miembros con invitación pendiente se incluirán una vez hayan aceptado unirse al evento.
            </p>
          )}
        </div>

        <div className="pt-2 flex justify-end gap-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={loading || compressing}
            className="px-5 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-xl text-xs shadow-md shadow-emerald-500/20 transition-all disabled:opacity-50"
          >
            {loading ? 'Guardando...' : 'Guardar Gasto'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
