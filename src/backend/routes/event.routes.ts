import { Router, Response } from 'express';
import { getDb } from '../db/connection';
import { requireAuth, AuthRequest } from '../middleware/auth.middleware';
import { calculateEventBalances } from '../services/minflow.service';

const router = Router();

router.use(requireAuth);

export async function logActivity(eventId: string, userName: string, action: string) {
  const db = await getDb();
  const id = `act_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  await db.run('INSERT INTO activity_logs (id, event_id, user_name, action) VALUES (?, ?, ?, ?)', [
    id,
    eventId,
    userName,
    action,
  ]);
}

// GET /api/events
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const db = await getDb();

    const events = await db.all(`
      SELECT e.*, 
             u.name as creator_name,
             (SELECT COUNT(*) FROM event_members WHERE event_id = e.id) as member_count,
             (SELECT COALESCE(SUM(amount), 0) FROM expenses WHERE event_id = e.id) as total_expenses
      FROM events e
      LEFT JOIN users u ON e.created_by = u.id
      ORDER BY e.date DESC, e.created_at DESC
    `);

    const currentUser = await db.get('SELECT id, name FROM users WHERE id = ?', req.user!.id);

    const result = [];
    for (const ev of events) {
      const members = await db.all('SELECT * FROM event_members WHERE event_id = ?', ev.id);
      const userMember = members.find(
        (m: any) => m.user_id === req.user!.id || m.name.toLowerCase() === currentUser?.name.toLowerCase()
      );

      let userBalance = 0;
      if (userMember) {
        const calc = await calculateEventBalances(ev.id);
        const mBal = calc.memberBalances.find((b) => b.memberId === userMember.id);
        if (mBal) {
          userBalance = mBal.netBalance;
        }
      }

      result.push({
        ...ev,
        members,
        userBalance,
      });
    }

    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/events
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const { name, description, currency, date, members } = req.body;

    if (!name || name.trim() === '') {
      return res.status(400).json({ error: 'El nombre del evento es obligatorio' });
    }

    const db = await getDb();
    const eventId = `evt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const eventDate = date || new Date().toISOString().split('T')[0];
    const eventCurrency = currency || 'USD';

    await db.run(
      `INSERT INTO events (id, name, description, currency, date, created_by) VALUES (?, ?, ?, ?, ?, ?)`,
      [eventId, name.trim(), description || '', eventCurrency, eventDate, req.user!.id]
    );

    const currentUser = await db.get('SELECT name, avatar_color FROM users WHERE id = ?', req.user!.id);
    const memberNames: string[] = Array.isArray(members) && members.length > 0 ? members : [currentUser?.name || req.user!.name];

    const hasCreator = memberNames.some((m) => m.trim().toLowerCase() === currentUser?.name.toLowerCase());
    if (!hasCreator) {
      memberNames.unshift(currentUser?.name || req.user!.name);
    }

    const colors = ['#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#06b6d4', '#64748b', '#ef4444'];

    for (let idx = 0; idx < memberNames.length; idx++) {
      const cleanName = memberNames[idx].trim();
      if (!cleanName) continue;

      const mId = `mem_${Date.now()}_${Math.random().toString(36).substring(2, 7)}_${idx}`;
      let linkedUserId = null;
      let mColor = colors[idx % colors.length];

      if (cleanName.toLowerCase() === currentUser?.name.toLowerCase()) {
        linkedUserId = req.user!.id;
        mColor = currentUser?.avatar_color || mColor;
      } else {
        const matchUser = await db.get('SELECT id, avatar_color FROM users WHERE LOWER(name) = LOWER(?)', cleanName);
        if (matchUser) {
          linkedUserId = matchUser.id;
          mColor = matchUser.avatar_color || mColor;
        }
      }

      await db.run(
        `INSERT INTO event_members (id, event_id, name, user_id, avatar_color) VALUES (?, ?, ?, ?, ?)`,
        [mId, eventId, cleanName, linkedUserId, mColor]
      );
    }

    await logActivity(eventId, req.user!.name, `creó el evento "${name.trim()}"`);

    return res.status(201).json({ id: eventId, message: 'Evento creado exitosamente' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/events/:id
router.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const db = await getDb();

    const event = await db.get(
      `SELECT e.*, u.name as creator_name FROM events e LEFT JOIN users u ON e.created_by = u.id WHERE e.id = ?`,
      id
    );

    if (!event) {
      return res.status(404).json({ error: 'Evento no encontrado' });
    }

    const members = await db.all('SELECT * FROM event_members WHERE event_id = ? ORDER BY created_at ASC', id);

    const expenses = await db.all(
      `SELECT ex.*, 
              pm.name as payer_name,
              pm.avatar_color as payer_avatar_color,
              u.name as creator_name
       FROM expenses ex
       JOIN event_members pm ON ex.payer_id = pm.id
       LEFT JOIN users u ON ex.created_by = u.id
       WHERE ex.event_id = ?
       ORDER BY ex.date DESC, ex.created_at DESC`,
      id
    );

    const expensesWithSplits = [];
    for (const exp of expenses) {
      const splits = await db.all(
        `SELECT es.*, em.name as member_name
         FROM expense_splits es
         JOIN event_members em ON es.member_id = em.id
         WHERE es.expense_id = ?`,
        exp.id
      );
      expensesWithSplits.push({
        ...exp,
        splits,
      });
    }

    const settlements = await db.all(
      `SELECT s.*, 
              fm.name as from_member_name,
              tm.name as to_member_name
       FROM settlements s
       JOIN event_members fm ON s.from_member_id = fm.id
       JOIN event_members tm ON s.to_member_id = tm.id
       WHERE s.event_id = ?
       ORDER BY s.date DESC, s.created_at DESC`,
      id
    );

    const activityLogs = await db.all('SELECT * FROM activity_logs WHERE event_id = ? ORDER BY created_at DESC LIMIT 50', id);

    const balanceSummary = await calculateEventBalances(id);

    return res.json({
      event,
      members,
      expenses: expensesWithSplits,
      settlements,
      activityLogs,
      balances: balanceSummary.memberBalances,
      suggestedSettlements: balanceSummary.suggestedSettlements,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// PUT /api/events/:id
router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { name, description, currency, date, newMemberName } = req.body;
    const db = await getDb();

    const event = await db.get('SELECT * FROM events WHERE id = ?', id);
    if (!event) {
      return res.status(404).json({ error: 'Evento no encontrado' });
    }

    if (name || description !== undefined || currency || date) {
      await db.run(
        `UPDATE events 
         SET name = COALESCE(?, name),
             description = COALESCE(?, description),
             currency = COALESCE(?, currency),
             date = COALESCE(?, date)
         WHERE id = ?`,
        [name?.trim() || null, description, currency || null, date || null, id]
      );
    }

    if (newMemberName && newMemberName.trim()) {
      const cleanName = newMemberName.trim();
      const existing = await db.get('SELECT id FROM event_members WHERE event_id = ? AND LOWER(name) = LOWER(?)', [
        id,
        cleanName,
      ]);
      if (!existing) {
        const mId = `mem_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const matchUser = await db.get('SELECT id, avatar_color FROM users WHERE LOWER(name) = LOWER(?)', cleanName);
        const colors = ['#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#06b6d4', '#64748b'];
        const randomColor = matchUser?.avatar_color || colors[Math.floor(Math.random() * colors.length)];

        await db.run(
          `INSERT INTO event_members (id, event_id, name, user_id, avatar_color) VALUES (?, ?, ?, ?, ?)`,
          [mId, id, cleanName, matchUser?.id || null, randomColor]
        );

        await logActivity(id, req.user!.name, `añadió a "${cleanName}" al evento`);
      }
    }

    return res.json({ message: 'Evento actualizado correctamente' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/events/:id
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const db = await getDb();

    const event = await db.get('SELECT name FROM events WHERE id = ?', id);
    if (!event) {
      return res.status(404).json({ error: 'Evento no encontrado' });
    }

    await db.run('DELETE FROM events WHERE id = ?', id);

    return res.json({ message: `Evento "${event.name}" eliminado` });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
