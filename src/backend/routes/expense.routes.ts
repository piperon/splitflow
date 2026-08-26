import { Router, Response } from 'express';
import { getDb } from '../db/connection';
import { requireAuth, AuthRequest } from '../middleware/auth.middleware';
import { logActivity } from './event.routes';

const router = Router({ mergeParams: true });

router.use(requireAuth);

// POST /api/events/:eventId/expenses
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const eventId = String(req.params.eventId);
    const { title, amount, category, locationStore, attachmentUrl, date, payerId, splitType, splits } = req.body;
    const userId = req.user!.id;
    const isAdmin = req.user!.role === 'admin';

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
    const event = await db.get('SELECT * FROM events WHERE id = ?', eventId);
    if (!event) {
      return res.status(404).json({ error: 'Evento no encontrado' });
    }

    // Permission check: User must be creator, accepted member, or admin
    const callerMember = await db.get(
      "SELECT id FROM event_members WHERE event_id = ? AND user_id = ? AND (status = 'accepted' OR status IS NULL)",
      [eventId, userId]
    );

    if (!isAdmin && event.created_by !== userId && !callerMember) {
      return res.status(403).json({ error: 'Debes haber aceptado la invitación a este evento para poder registrar gastos' });
    }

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

    const type = splitType || 'equal';
    let processedSplits: { memberId: string; amount: number; percentage?: number; shares?: number }[] = [];

    if (type === 'equal') {
      const selectedMemberIds: string[] =
        Array.isArray(splits) && splits.length > 0
          ? splits.map((s: any) => String(s.memberId))
          : members.map((m) => m.id);

      if (selectedMemberIds.length === 0) {
        return res.status(400).json({ error: 'Debes seleccionar al menos un participante para la división' });
      }

      const shareAmount = Math.round((numericAmount / selectedMemberIds.length) * 100) / 100;
      let currentSum = 0;

      processedSplits = selectedMemberIds.map((mId, index) => {
        let splitAmt = shareAmount;
        if (index === selectedMemberIds.length - 1) {
          splitAmt = Math.round((numericAmount - currentSum) * 100) / 100;
        } else {
          currentSum += splitAmt;
        }
        return { memberId: mId, amount: splitAmt };
      });
    } else if (type === 'percentage') {
      if (!Array.isArray(splits) || splits.length === 0) {
        return res.status(400).json({ error: 'Se requieren los porcentajes para cada miembro' });
      }

      const totalPercentage = splits.reduce((sum: number, s: any) => sum + (parseFloat(s.percentage) || 0), 0);
      if (Math.abs(totalPercentage - 100) > 0.1) {
        return res.status(400).json({ error: `La suma de los porcentajes debe ser 100% (Suma actual: ${totalPercentage.toFixed(1)}%)` });
      }

      let currentSum = 0;
      processedSplits = splits.map((s: any, idx: number) => {
        const pct = parseFloat(s.percentage) || 0;
        let splitAmt = Math.round(numericAmount * (pct / 100) * 100) / 100;
        if (idx === splits.length - 1) {
          splitAmt = Math.round((numericAmount - currentSum) * 100) / 100;
        } else {
          currentSum += splitAmt;
        }
        return { memberId: String(s.memberId), amount: splitAmt, percentage: pct };
      });
    } else if (type === 'shares') {
      if (!Array.isArray(splits) || splits.length === 0) {
        return res.status(400).json({ error: 'Se requieren las partes/shares para cada miembro' });
      }

      const totalShares = splits.reduce((sum: number, s: any) => sum + (parseFloat(s.shares) || 0), 0);
      if (totalShares <= 0) {
        return res.status(400).json({ error: 'La suma total de partes debe ser mayor a cero' });
      }

      let currentSum = 0;
      processedSplits = splits.map((s: any, idx: number) => {
        const sh = parseFloat(s.shares) || 0;
        let splitAmt = Math.round(numericAmount * (sh / totalShares) * 100) / 100;
        if (idx === splits.length - 1) {
          splitAmt = Math.round((numericAmount - currentSum) * 100) / 100;
        } else {
          currentSum += splitAmt;
        }
        return { memberId: String(s.memberId), amount: splitAmt, shares: sh };
      });
    } else if (type === 'exact') {
      if (!Array.isArray(splits) || splits.length === 0) {
        return res.status(400).json({ error: 'Se requieren los montos exactos para cada miembro' });
      }

      const totalExact = splits.reduce((sum: number, s: any) => sum + (parseFloat(s.amount) || 0), 0);
      if (Math.abs(totalExact - numericAmount) > 0.01) {
        return res.status(400).json({ error: `La suma de montos exactos ($${totalExact.toFixed(2)}) debe ser igual al total ($${numericAmount.toFixed(2)})` });
      }

      processedSplits = splits.map((s: any) => ({
        memberId: String(s.memberId),
        amount: Math.round((parseFloat(s.amount) || 0) * 100) / 100,
      }));
    }

    const expenseId = `exp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const expenseDate = date || new Date().toISOString().split('T')[0];
    const expenseCategory = category || 'General';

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

    for (let idx = 0; idx < processedSplits.length; idx++) {
      const sp = processedSplits[idx];
      const splitId = `spl_${Date.now()}_${Math.random().toString(36).substring(2, 7)}_${idx}`;
      await db.run(
        `INSERT INTO expense_splits (id, expense_id, member_id, amount, percentage, shares)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [splitId, expenseId, sp.memberId, sp.amount, sp.percentage || null, sp.shares || null]
      );
    }

    await logActivity(
      eventId,
      req.user!.name,
      `registró el gasto "${title.trim()}" por $${numericAmount.toFixed(2)} ${event.currency} (pagado por ${payer.name})`
    );

    return res.status(201).json({ id: expenseId, message: 'Gasto registrado correctamente' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/events/:eventId/expenses/:expenseId
router.delete('/:expenseId', async (req: AuthRequest, res: Response) => {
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

    const event = await db.get('SELECT created_by FROM events WHERE id = ?', eventId);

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
    return res.status(500).json({ error: err.message });
  }
});

export default router;
