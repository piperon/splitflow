import React, { useState, useEffect } from 'react';
import { Modal } from './Modal';
import { apiRequest } from '../utils/api';
import { compressImageFile } from '../utils/imageCompressor';
import { useAuth } from '../context/AuthContext';
import { MemberBadge } from './MemberBadge';
import {
  Calendar,
  DollarSign,
  Tag,
  Users,
  Camera,
  Image as ImageIcon,
  Trash2,
  Search,
  Check,
  UserPlus,
  Shield,
} from 'lucide-react';

interface RegisteredUser {
  id: string;
  username: string;
  name: string;
  role: string;
  avatar_color?: string;
}

interface AddEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEventCreated: () => void;
}

export const AddEventModal: React.FC<AddEventModalProps> = ({ isOpen, onClose, onEventCreated }) => {
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [currency, setCurrency] = useState('COP');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [imageUrl, setImageUrl] = useState('');

  // Registered users and invited selection
  const [availableUsers, setAvailableUsers] = useState<RegisteredUser[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [loadingUsers, setLoadingUsers] = useState(false);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [compressing, setCompressing] = useState(false);

  const currencies = ['COP', 'USD', 'EUR', 'MXN', 'GBP', 'ARS', 'CLP', 'BRL'];

  // Preset Event Covers
  const presetCovers = [
    { label: 'Playa / Cancún', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80' },
    { label: 'Montaña / Camping', url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80' },
    { label: 'Cena / Restaurante', url: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80' },
    { label: 'Fiesta / Noche', url: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=800&q=80' },
    { label: 'Vuelo / Viaje', url: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=800&q=80' },
  ];

  useEffect(() => {
    if (isOpen) {
      fetchRegisteredUsers();
    }
  }, [isOpen]);

  const fetchRegisteredUsers = async () => {
    try {
      setLoadingUsers(true);
      const data = await apiRequest<RegisteredUser[]>('/users');
      setAvailableUsers(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      setError('La imagen es demasiado grande. Elige una de máximo 15MB.');
      return;
    }

    setCompressing(true);
    try {
      const compressedData = await compressImageFile(file, 1600, 1600, 0.8);
      setImageUrl(compressedData);
      setError('');
    } catch (err: any) {
      setError('Error al procesar la imagen.');
    } finally {
      setCompressing(false);
    }
  };

  const toggleSelectUser = (uId: string) => {
    if (selectedUserIds.includes(uId)) {
      setSelectedUserIds(selectedUserIds.filter((id) => id !== uId));
    } else {
      setSelectedUserIds([...selectedUserIds, uId]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('El nombre del evento es requerido');
      return;
    }

    setLoading(true);
    try {
      await apiRequest('/events', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          currency,
          date,
          image_url: imageUrl || null,
          invitedUserIds: selectedUserIds,
        }),
      });

      onEventCreated();
      onClose();
      // Reset form
      setName('');
      setDescription('');
      setImageUrl('');
      setSelectedUserIds([]);
    } catch (err: any) {
      setError(err.message || 'Error al crear el evento');
    } finally {
      setLoading(false);
    }
  };

  // Filter other users (exclude current user)
  const otherUsers = availableUsers.filter((u) => u.id !== user?.id);
  const filteredUsers = otherUsers.filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    return u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q);
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Crear Nuevo Evento o Viaje" maxWidth="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg text-rose-700 dark:text-rose-300 text-sm">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
            Nombre del Evento / Viaje *
          </label>
          <div className="relative">
            <Tag className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              required
              placeholder="Ej. Viaje a Cancún 2026, Asado Fin de Semana"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Image Attachment for Event Header */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
            Imagen / Portada del Evento
          </label>
          
          {compressing ? (
            <div className="p-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-900 text-center text-xs text-slate-500 animate-pulse mb-2">
              Procesando portada de evento...
            </div>
          ) : imageUrl ? (
            <div className="relative rounded-xl overflow-hidden h-36 group border border-slate-200 dark:border-slate-800 mb-2">
              <img src={imageUrl} alt="Portada" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="p-2 bg-rose-600 text-white rounded-full hover:bg-rose-700 transition-colors shadow-lg"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 mb-2">
              <label className="flex flex-col items-center justify-center p-3 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl hover:border-emerald-500 dark:hover:border-emerald-500 cursor-pointer bg-slate-50 dark:bg-slate-900/50 transition-colors text-center">
                <Camera className="w-5 h-5 text-emerald-500 mb-1" />
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Tomar foto / Galería</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleImageFileChange}
                  className="hidden"
                />
              </label>

              <label className="flex flex-col items-center justify-center p-3 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl hover:border-emerald-500 dark:hover:border-emerald-500 cursor-pointer bg-slate-50 dark:bg-slate-900/50 transition-colors text-center">
                <ImageIcon className="w-5 h-5 text-teal-500 mb-1" />
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Cargar Imagen</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileChange}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {/* Quick Preset Images */}
          <div className="flex flex-wrap gap-1.5">
            <span className="text-[11px] text-slate-400 dark:text-slate-500 self-center mr-1">Preajustes:</span>
            {presetCovers.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setImageUrl(preset.url)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors ${
                  imageUrl === preset.url
                    ? 'bg-emerald-500 text-white border-emerald-500'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Moneda Principal
            </label>
            <div className="relative">
              <DollarSign className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                {currencies.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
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
                className="w-full pl-9 pr-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
            Descripción (Opcional)
          </label>
          <textarea
            rows={2}
            placeholder="Notas o detalles adicionales..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full p-3 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none resize-none"
          />
        </div>

        {/* Collaborative User Selection */}
        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Invitar Participantes ({1 + selectedUserIds.length})
            </label>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
              <Shield className="w-3 h-3" /> Tú eres el organizador
            </span>
          </div>

          {/* Organizer Card (Always included) */}
          {user && (
            <div className="flex items-center justify-between p-2.5 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800/60">
              <div className="flex items-center gap-2">
                <MemberBadge name={user.name} color={user.avatarColor} size="sm" showName={false} />
                <div>
                  <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 block">
                    {user.name} (Tú)
                  </span>
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-mono">@{user.username}</span>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-200 dark:bg-emerald-800 text-emerald-800 dark:text-emerald-100">
                Organizador
              </span>
            </div>
          )}

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Selecciona a otros usuarios creados por el administrador para invitarlos al evento. Recibirán una invitación que deberán aceptar desde su cuenta.
          </p>

          {/* Search box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar usuarios por nombre o @usuario..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          {/* User selector list */}
          <div className="max-h-40 overflow-y-auto space-y-1.5 p-1 border border-slate-100 dark:border-slate-800/80 rounded-xl bg-slate-50/50 dark:bg-slate-950/40">
            {loadingUsers ? (
              <div className="text-center py-4 text-xs text-slate-400">Cargando lista de usuarios...</div>
            ) : otherUsers.length === 0 ? (
              <div className="text-center py-4 text-xs text-slate-400">
                No hay otros usuarios registrados en el sistema por el administrador.
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="text-center py-4 text-xs text-slate-400">
                No se encontraron usuarios que coincidan con la búsqueda.
              </div>
            ) : (
              filteredUsers.map((u) => {
                const isSelected = selectedUserIds.includes(u.id);
                return (
                  <div
                    key={u.id}
                    onClick={() => toggleSelectUser(u.id)}
                    className={`flex items-center justify-between p-2 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/50'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-850'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <MemberBadge name={u.name} color={u.avatar_color} size="sm" showName={false} />
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white block truncate">
                          {u.name}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">@{u.username}</span>
                      </div>
                    </div>

                    <div
                      className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                        isSelected
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3" />}
                    </div>
                  </div>
                );
              })
            )}
          </div>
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
            className="px-5 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-xl text-xs shadow-md shadow-emerald-500/20 transition-all disabled:opacity-50 flex items-center gap-1.5"
          >
            <UserPlus className="w-4 h-4" />
            {loading ? 'Creando evento...' : 'Crear Evento e Invitar'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
