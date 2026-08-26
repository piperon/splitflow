import { Router, Response } from 'express';
import { getDb } from '../db/connection';
import { requireAuth, AuthRequest } from '../middleware/auth.middleware';
import { requireEventEditor } from '../middleware/eventAccess.middleware';
import { logActivity } from './event.routes';
import { computeSplits, SplitType, SplitValidationError } from '../services/split.service';
import { genId } from '../utils/id';
import { handleServerError } from '../utils/errors';

const router = Router({ mergeParams: true });

router.use(requireAuth);

// POST /api/events/:eventId/expenses
router.post('/', requireEventEditor, async (req: AuthRequest, res: Response) => {
  try {
    const eventId = String(req.params.eventId);
    const { title, amount, category, locationStore, attachmentUrl, date, payerId, splitType, splits } = req.body;
    const userId = req.user!.id;

    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'El título del gasto es obligatorio' });
    }

    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ error: 'El monto debe ser un número mayor a cero' });
    }

    if (!payerId) {
      return res.status(400).json({ error: 'Debes seleccionar quién pagó el gasto' });
    }

    const db = await getDb();
    const event = (req as any).eventAccess.event;

    const payer = await db.get(
      "SELECT name FROM event_members WHERE id = ? AND event_id = ? AND (status = 'accepted' OR status IS NULL)",
      [payerId, eventId]
    );
    if (!payer) {
      return res.status(400).json({ error: 'El pagador seleccionado debe ser un miembro activo del evento' });
    }

    const members = await db.all(
      "SELECT id, name FROM event_members WHERE event_id = ? AND (status = 'accepted' OR status IS NULL)",
      eventId
    );
    if (members.length === 0) {
      return res.status(400).json({ error: 'El evento no tiene miembros activos' });
    }

    const type: SplitType = (splitType || 'equal') as SplitType;
    const activeMemberIds = members.map((m) => m.id);

    let processedSplits;
    try {
      processedSplits = computeSplits(type, numericAmount, splits, activeMemberIds);
    } catch (e) {
      if (e instanceof SplitValidationError) {
        return res.status(400).json({ error: e.message });
      }
      throw e;
    }

    // Validar que todos los miembros de la división pertenezcan al evento y estén activos.
    const activeMemberSet = new Set(activeMemberIds);
    const invalidSplit = processedSplits.find((sp) => !activeMemberSet.has(sp.memberId));
    if (invalidSplit) {
      return res.status(400).json({ error: 'Todos los participantes de la división deben ser miembros activos del evento' });
    }

    const expenseId = genId('exp');
    const expenseDate = date || new Date().toISOString().split('T')[0];
    const expenseCategory = category || 'General';

    // Transacción: el gasto y sus divisiones se guardan de forma atómica.
    await db.run('BEGIN');
    try {
      await db.run(
        `INSERT INTO expenses (id, event_id, title, amount, currency, category, location_store, attachment_url, date, payer_id, split_type, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          expenseId,
          eventId,
          title.trim(),
          numericAmount,
          event.currency,
          expenseCategory,
          locationStore || null,
          attachmentUrl || null,
          expenseDate,
          payerId,
          type,
          userId,
        ]
      );

      for (const sp of processedSplits) {
        await db.run(
          `INSERT INTO expense_splits (id, expense_id, member_id, amount, percentage, shares)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [genId('spl'), expenseId, sp.memberId, sp.amount, sp.percentage ?? null, sp.shares ?? null]
        );
      }

      await db.run('COMMIT');
    } catch (txErr) {
      await db.run('ROLLBACK').catch(() => {});
      throw txErr;
    }

    await logActivity(
      eventId,
      req.user!.name,
      `registró el gasto "${title.trim()}" por $${numericAmount.toFixed(2)} ${event.currency} (pagado por ${payer.name})`
    );

    return res.status(201).json({ id: expenseId, message: 'Gasto registrado correctamente' });
  } catch (err: any) {
    return handleServerError(res, err, 'expenses/create');
  }
});

// DELETE /api/events/:eventId/expenses/:expenseId
router.delete('/:expenseId', requireEventEditor, async (req: AuthRequest, res: Response) => {
  try {
    const eventId = String(req.params.eventId);
    const expenseId = String(req.params.expenseId);
    const db = await getDb();
    const userId = req.user!.id;
    const isAdmin = req.user!.role === 'admin';

    const expense = await db.get('SELECT * FROM expenses WHERE id = ? AND event_id = ?', [
      expenseId,
      eventId,
    ]);

    if (!expense) {
      return res.status(404).json({ error: 'Gasto no encontrado' });
    }

    const event = (req as any).eventAccess.event;

    // Permission check: Expense creator, event creator, or admin
    if (!isAdmin && expense.created_by !== userId && event?.created_by !== userId) {
      return res.status(403).json({ error: 'Solo quien registró el gasto, el creador del evento o un administrador pueden eliminarlo' });
    }

    await db.run('DELETE FROM expenses WHERE id = ?', expenseId);
    await logActivity(
      eventId,
      req.user!.name,
      `eliminó el gasto "${expense.title}" por $${expense.amount.toFixed(2)} ${expense.currency}`
    );

    return res.json({ message: 'Gasto eliminado' });
  } catch (err: any) {
    return handleServerError(res, err, 'expenses/delete');
  }
});

export default router;
