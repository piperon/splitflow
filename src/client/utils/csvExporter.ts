import { apiRequest } from './api';

export async function downloadEventCSV(eventId: string, eventName: string) {
  try {
    // La autenticación viaja en la cookie httpOnly; basta con incluir credenciales.
    const res = await fetch(`/api/events/${eventId}/export/csv`, {
      method: 'GET',
      credentials: 'include',
    });

    if (!res.ok) {
      throw new Error('Error al generar el archivo CSV');
    }

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = eventName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    a.download = `splitflow_${safeName}_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  } catch (err: any) {
    alert(err.message || 'Error al descargar el archivo CSV');
  }
}
