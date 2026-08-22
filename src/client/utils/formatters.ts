export function formatCurrency(amount: number | null | undefined, currency = 'COP'): string {
  const numericVal = typeof amount === 'number' && !isNaN(amount) ? amount : (parseFloat(amount as any) || 0);

  const curr = currency || 'COP';

  try {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: curr,
      minimumFractionDigits: curr === 'COP' ? 0 : 2,
      maximumFractionDigits: curr === 'COP' ? 0 : 2,
    }).format(numericVal);
  } catch (_) {
    return `$${numericVal.toFixed(curr === 'COP' ? 0 : 2)} ${curr}`;
  }
}

export function formatDate(dateString: string): string {
  if (!dateString) return '';
  try {
    const parts = dateString.split('-');
    if (parts.length === 3) {
      const date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
      return new Intl.DateTimeFormat('es-CO', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(date);
    }
    return dateString;
  } catch (_) {
    return dateString;
  }
}

export function formatDateTime(dateTimeString: string): string {
  if (!dateTimeString) return '';
  try {
    const date = new Date(dateTimeString);
    return new Intl.DateTimeFormat('es-CO', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch (_) {
    return dateTimeString;
  }
}
