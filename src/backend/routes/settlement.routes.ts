import { Router, Response } from 'express';
import { getDb } from '../db/connection';
import { requireAuth, AuthRequest } from '../middleware/auth.middleware';
import { requireEventEditor } from '../middleware/eventAccess.middleware';
import { logActivity } from './event.routes';
import { genId } from '../utils/id';
import { handleServerError } from '../utils/errors';

const router = Router({ mergeParams: true });

router.use(requireAuth);

// POST /api/events/:eventId/settlements
router.post('/', requireEventEditor, async (req: AuthRequest, res: Response) => {
  try {
    const eventId = String(req.params.eventId);
    const { fromMemberId, toMemberId, amount, date, notes } = req.body;

    if (!fromMemberId || !toMemberId) {
      return res.status(400).json({ error: 'Debes especificar quién paga y quién recibe' });
    }

    if (fromMemberId === toMemberId) {
      return res.status(400).json({ error: 'El pagador y el receptor no pueden ser la misma persona' });
    }

    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ error: 'El monto del pago debe ser mayor a cero' });
    }

    const db = await getDb();
    const event = (req as any).eventAccess.event;

    const fromMember = await db.get(
      "SELECT name FROM event_members WHERE id = ? AND event_id = ? AND (status = 'accepted' OR status IS NULL)",
      [fromMemberId, eventId]
    );
    const toMember = await db.get(
      "SELECT name FROM event_members WHERE id = ? AND event_id = ? AND (status = 'accepted' OR status IS NULL)",
      [toMemberId, eventId]
    );

    if (!fromMember || !toMember) {
      return res.status(400).json({ error: 'Los participantes seleccionados deben ser miembros activos de este evento' });
    }

    const settlementId = genId('stl');
    const settlementDate = date || new Date().toISOString().split('T')[0];

    await db.run(
      `INSERT INTO settlements (id, event_id, from_member_id, to_member_id, amount, currency, date, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        settlementId,
        eventId,
        fromMemberId,
        toMemberId,
        numericAmount,
        event.currency,
        settlementDate,
        notes || '',
        req.user!.id,
      ]
    );

    await logActivity(
      eventId,
      req.user!.name,
      `registró un pago directo de $${numericAmount.toFixed(2)} ${event.currency} de ${fromMember.name} a ${toMember.name}`
    );

    return res.status(201).json({ id: settlementId, message: 'Pago/reembolso registrado correctamente' });
  } catch (err: any) {
    return handleServerError(res, err, 'settlements/create');
  }
});

// DELETE /api/events/:eventId/settlements/:settlementId
router.delete('/:settlementId', requireEventEditor, async (req: AuthRequest, res: Response) => {
  try {
    const eventId = String(req.params.eventId);
    const settlementId = String(req.params.settlementId);
    const db = await getDb();
    const userId = req.user!.id;
    const isAdmin = req.user!.role === 'admin';

    const settlement = await db.get(
      `SELECT s.*, fm.name as from_name, tm.name as to_name
       FROM settlements s
       JOIN event_members fm ON s.from_member_id = fm.id
       JOIN event_members tm ON s.to_member_id = tm.id
       WHERE s.id = ? AND s.event_id = ?`,
      [settlementId, eventId]
    );

    if (!settlement) {
      return res.status(404).json({ error: 'Pago no encontrado' });
    }

    const event = (req as any).eventAccess.event;

    // Permission check: Settlement creator, event creator, or admin
    if (!isAdmin && settlement.created_by !== userId && event?.created_by !== userId) {
      return res.status(403).json({ error: 'Solo quien registró el pago, el creador del evento o un administrador pueden eliminarlo' });
    }

    await db.run('DELETE FROM settlements WHERE id = ?', settlementId);
    await logActivity(
      eventId,
      req.user!.name,
      `eliminó el pago de $${settlement.amount.toFixed(2)} ${settlement.currency} de ${settlement.from_name} a ${settlement.to_name}`
    );

    return res.json({ message: 'Pago eliminado' });
  } catch (err: any) {
    return handleServerError(res, err, 'settlements/delete');
  }
});

export default router;
