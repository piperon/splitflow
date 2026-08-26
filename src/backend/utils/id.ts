import { randomUUID } from 'crypto';

/**
 * Genera un identificador único con prefijo de dominio (ej. `evt_`, `exp_`).
 * Usa UUID v4 criptográfico para evitar colisiones bajo concurrencia,
 * a diferencia de `Date.now() + Math.random()`.
 */
export function genId(prefix: string): string {
  return `${prefix}_${randomUUID()}`;
}
