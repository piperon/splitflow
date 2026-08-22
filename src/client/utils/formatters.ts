export function formatCurrency(amount: number, currency: string = 'USD'): string {
  try {
    const symbolMap: Record<string, string> = {
      USD: '$',
      EUR: '€',
      GBP: '£',
      COP: '$',
      MXN: '$',
      ARS: '$',
      CLP: '$',
      BRL: 'R$',
    };

    const symbol = symbolMap[currency.toUpperCase()] || '$';
    const formatted = new Intl.NumberFormat('es-ES', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Math.abs(amount));

    return `${amount < 0 ? '-' : ''}${symbol}${formatted} ${currency.toUpperCase()}`;
  } catch (e) {
    return `${amount < 0 ? '-' : ''}$${Math.abs(amount).toFixed(2)} ${currency}`;
  }
}

export function formatDate(dateString: string): string {
  try {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('es-ES', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch (e) {
    return dateString;
  }
}

export function formatDateTime(dateString: string): string {
  try {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('es-ES', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch (e) {
    return dateString;
  }
}
