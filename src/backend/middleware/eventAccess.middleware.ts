import { Response, NextFunction } from 'express';
import { getDb } from '../db/connection';
import { AuthRequest } from './auth.middleware';

/**
 * Resuelve el ID del evento desde los parámetros de ruta.
 * Las rutas de eventos usan `:id`; las anidadas (gastos, pagos) usan `:eventId`.
 */
function resolveEventId(req: AuthRequest): string | undefined {
  return (req.params.eventId as string) || (req.params.id as string);
}

interface EventAccessContext {
  event: any;
  member: any | null;
  isCreator: boolean;
  isAdmin: boolean;
  isAcceptedMember: boolean;
  isPendingMember: boolean;
}

async function loadContext(req: AuthRequest): Promise<{ ctx?: EventAccessContext; error?: { status: number; message: string } }> {
  const eventId = resolveEventId(req);
  if (!eventId) {
    return { error: { status: 400, message: 'Falta el identificador del evento' } };
  }

  const db = await getDb();
  const event = await db.get('SELECT * FROM events WHERE id = ?', eventId);
  if (!event) {
    return { error: { status: 404, message: 'Evento no encontrado' } };
  }

  const userId = req.user!.id;
  const isAdmin = req.user!.role === 'admin';
  const member = await db.get('SELECT * FROM event_members WHERE event_id = ? AND user_id = ?', [eventId, userId]);
  const isCreator = event.created_by === userId;
  const isAcceptedMember = !!member && (member.status === 'accepted' || !member.status);
  const isPendingMember = !!member && member.status === 'pending';

  return {
    ctx: { event, member: member || null, isCreator, isAdmin, isAcceptedMember, isPendingMember },
  };
}

/**
 * Acceso de lectura: creador, miembro aceptado, invitado pendiente o admin.
 * Adjunta el contexto a `req.eventAccess` para su reutilización en el handler.
 */
export async function requireEventAccess(req: AuthRequest, res: Response, next: NextFunction) {
  const { ctx, error } = await loadContext(req);
  if (error) return res.status(error.status).json({ error: error.message });
  if (!ctx!.isAdmin && !ctx!.isCreator && !ctx!.isAcceptedMember && !ctx!.isPendingMember) {
    return res.status(403).json({ error: 'No tienes permiso para acceder a este evento' });
  }
  (req as any).eventAccess = ctx;
  return next();
}

/**
 * Acceso de escritura: creador, miembro aceptado o admin.
 * Los invitados pendientes NO pueden modificar hasta aceptar.
 */
export async function requireEventEditor(req: AuthRequest, res: Response, next: NextFunction) {
  const { ctx, error } = await loadContext(req);
  if (error) return res.status(error.status).json({ error: error.message });
  if (!ctx!.isAdmin && !ctx!.isCreator && !ctx!.isAcceptedMember) {
    return res.status(403).json({ error: 'Debes ser miembro activo del evento (invitación aceptada) para realizar esta acción' });
  }
  (req as any).eventAccess = ctx;
  return next();
}
