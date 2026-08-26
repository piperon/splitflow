import { Response } from 'express';

/**
 * Responde un error 500 sin filtrar detalles internos al cliente.
 * El detalle real se registra en el servidor para depuración.
 */
export function handleServerError(res: Response, err: any, context = 'request') {
  console.error(`[SplitFlow] Error en ${context}:`, err);
  return res.status(500).json({ error: 'Ocurrió un error interno en el servidor. Inténtalo de nuevo más tarde.' });
}
