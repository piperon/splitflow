import { Router, Response } from 'express';
import { getDb } from '../db/connection';
import { requireAuth, AuthRequest } from '../middleware/auth.middleware';
import { calculateEventBalances } from '../services/minflow.service';

const router = Router();

router.use(requireAuth);

export async function logActivity(eventId: string, userName: string, action: string) {
  try {
    const db = await getDb();
    const id = `act_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    await db.run('INSERT INTO activity_logs (id, event_id, user_name, action) VALUES (?, ?, ?, ?)', [
      id,
      eventId,
      userName,
      action,
    ]);
  } catch (e) {
    console.error('Error logging activity:', e);
  }
}

// GET /api/events - List events for current user (where member is accepted or creator)
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const db = await getDb();
    const userId = req.user!.id;
    const isAdmin = req.user!.role === 'admin';
    const showAll = req.query.all === 'true' && isAdmin;

    let eventsQuery = `
      SELECT DISTINCT e.*, 
             u.name as creator_name,
             (SELECT COUNT(*) FROM event_members WHERE event_id = e.id AND (status = 'accepted' OR status IS NULL)) as member_count,
             (SELECT COUNT(*) FROM event_members WHERE event_id = e.id AND status = 'pending') as pending_count,
             (SELECT COALESCE(SUM(amount), 0) FROM expenses WHERE event_id = e.id) as total_expenses
      FROM events e
      LEFT JOIN users u ON e.created_by = u.id
    `;

    const params: any[] = [];
    if (!showAll) {
      eventsQuery += `
        WHERE e.created_by = ? 
           OR EXISTS (
             SELECT 1 FROM event_members em 
             WHERE em.event_id = e.id 
               AND em.user_id = ? 
               AND (em.status = 'accepted' OR em.status IS NULL)
           )
      `;
      params.push(userId, userId);
    }

    eventsQuery += ` ORDER BY e.date DESC, e.created_at DESC`;

    const events = await db.all(eventsQuery, params);

    // Count pending invitations for user
    const pendingInvitationsRow = await db.get(
      `SELECT COUNT(*) as count FROM event_members WHERE user_id = ? AND status = 'pending'`,
      userId
    );
    const pendingInvitationsCount = pendingInvitationsRow?.count || 0;

    const result = [];
    for (const ev of events) {
      const members = await db.all('SELECT * FROM event_members WHERE event_id = ? ORDER BY created_at ASC', ev.id);
      const userMember = members.find(
        (m: any) => m.user_id === userId
      );

      let userBalance = 0;
      if (userMember && (userMember.status === 'accepted' || !userMember.status)) {
        const calc = await calculateEventBalances(ev.id);
        const mBal = calc.memberBalances.find((b) => b.memberId === userMember.id);
        if (mBal) {
          userBalance = mBal.netBalance;
        }
      }

      result.push({
        ...ev,
        members,
        userMemberId: userMember?.id || null,
        userMemberStatus: userMember?.status || (ev.created_by === userId ? 'accepted' : null),
        userBalance,
      });
    }

    return res.json({
      events: result,
      pendingInvitationsCount,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/events - Create new event and invite existing users
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const { name, description, currency, date, image_url, invitedUserIds } = req.body;

    if (!name || name.trim() === '') {
      return res.status(400).json({ error: 'El nombre del evento es obligatorio' });
    }

    const db = await getDb();
    const eventId = `evt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const eventDate = date || new Date().toISOString().split('T')[0];
    const eventCurrency = currency || 'COP';
    const userId = req.user!.id;

    await db.run(
      `INSERT INTO events (id, name, description, currency, date, image_url, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [eventId, name.trim(), description || '', eventCurrency, eventDate, image_url || null, userId]
    );

    const currentUser = await db.get('SELECT name, avatar_color FROM users WHERE id = ?', userId);
    const creatorColor = currentUser?.avatar_color || '#10b981';

    // 1. Add creator automatically as ACCEPTED member
    const creatorMemberId = `mem_${Date.now()}_${Math.random().toString(36).substring(2, 7)}_creator`;
    await db.run(
      `INSERT INTO event_members (id, event_id, name, user_id, status, invited_by, avatar_color) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [creatorMemberId, eventId, currentUser?.name || req.user!.name, userId, 'accepted', userId, creatorColor]
    );

    const invitedNames: string[] = [];

    // 2. Add invited users as PENDING members (must exist in users table)
    if (Array.isArray(invitedUserIds) && invitedUserIds.length > 0) {
      for (let idx = 0; idx < invitedUserIds.length; idx++) {
        const invUserId = String(invitedUserIds[idx]);
        if (invUserId === userId) continue; // Skip creator

        const targetUser = await db.get('SELECT id, name, avatar_color FROM users WHERE id = ?', invUserId);
        if (!targetUser) continue;

        const mId = `mem_${Date.now()}_${Math.random().toString(36).substring(2, 7)}_${idx}`;
        await db.run(
          `INSERT INTO event_members (id, event_id, name, user_id, status, invited_by, avatar_color) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [mId, eventId, targetUser.name, targetUser.id, 'pending', userId, targetUser.avatar_color || '#3b82f6']
        );
        invitedNames.push(targetUser.name);
      }
    }

    const logMsg = invitedNames.length > 0
      ? `creó el evento "${name.trim()}" e invitó a: ${invitedNames.join(', ')}`
      : `creó el evento "${name.trim()}"`;

    await logActivity(eventId, currentUser?.name || req.user!.name, logMsg);

    const createdEvent = await db.get('SELECT * FROM events WHERE id = ?', eventId);
    const createdMembers = await db.all('SELECT * FROM event_members WHERE event_id = ?', eventId);

    return res.status(201).json({
      ...createdEvent,
      members: createdMembers,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/events/:id - Get event details
router.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const db = await getDb();
    const userId = req.user!.id;
    const isAdmin = req.user!.role === 'admin';

    const event = await db.get(
      `SELECT e.*, u.name as creator_name 
       FROM events e 
       LEFT JOIN users u ON e.created_by = u.id 
       WHERE e.id = ?`,
      id
    );

    if (!event) {
      return res.status(404).json({ error: 'Evento no encontrado' });
    }

    const members = await db.all(
      `SELECT em.*, u.username, u_inv.name as inviter_name
       FROM event_members em
       LEFT JOIN users u ON em.user_id = u.id
       LEFT JOIN users u_inv ON em.invited_by = u_inv.id
       WHERE em.event_id = ?
       ORDER BY (CASE WHEN em.status = 'accepted' OR em.status IS NULL THEN 0 ELSE 1 END), em.created_at ASC`,
      id
    );

    const userMember = members.find((m: any) => m.user_id === userId);
    const isCreator = event.created_by === userId;
    const isAcceptedMember = userMember && (userMember.status === 'accepted' || !userMember.status);
    const isPendingMember = userMember && userMember.status === 'pending';

    // Access check: Only creator, accepted members, pending invited members, or admin can access
    if (!isAdmin && !isCreator && !isAcceptedMember && !isPendingMember) {
      return res.status(403).json({ error: 'No tienes permiso para acceder a este evento' });
    }

    const expenses = await db.all(
      `SELECT exp.*, m.name as payer_name, m.avatar_color as payer_color, u.name as creator_name
       FROM expenses exp
       JOIN event_members m ON exp.payer_id = m.id
       LEFT JOIN users u ON exp.created_by = u.id
       WHERE exp.event_id = ?
       ORDER BY exp.date DESC, exp.created_at DESC`,
      id
    );

    for (const exp of expenses) {
      const splits = await db.all(
        `SELECT es.*, m.name as member_name, m.avatar_color as member_color
         FROM expense_splits es
         JOIN event_members m ON es.member_id = m.id
         WHERE es.expense_id = ?`,
        exp.id
      );
      exp.splits = splits;
    }

    const settlements = await db.all(
      `SELECT s.*, 
              fm.name as from_member_name, fm.avatar_color as from_member_color,
              tm.name as to_member_name, tm.avatar_color as to_member_color,
              u.name as creator_name
       FROM settlements s
       JOIN event_members fm ON s.from_member_id = fm.id
       JOIN event_members tm ON s.to_member_id = tm.id
       LEFT JOIN users u ON s.created_by = u.id
       WHERE s.event_id = ?
       ORDER BY s.date DESC, s.created_at DESC`,
      id
    );

    const activityLogs = await db.all(
      'SELECT * FROM activity_logs WHERE event_id = ? ORDER BY created_at DESC LIMIT 50',
      id
    );

    const balanceSummary = await calculateEventBalances(id);

    return res.json({
      event,
      members,
      expenses,
      settlements,
      activityLogs,
      balanceSummary,
      userMember,
      isPendingInvitation: !!isPendingMember,
      canEdit: isCreator || isAcceptedMember || isAdmin,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/events/:id/invite - Invite existing users to an event
router.post('/:id/invite', async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const { userIds } = req.body;
    const db = await getDb();
    const userId = req.user!.id;
    const isAdmin = req.user!.role === 'admin';

    const event = await db.get('SELECT * FROM events WHERE id = ?', id);
    if (!event) {
      return res.status(404).json({ error: 'Evento no encontrado' });
    }

    // Check caller permission (must be creator, accepted member, or admin)
    const callerMember = await db.get(
      "SELECT id FROM event_members WHERE event_id = ? AND user_id = ? AND (status = 'accepted' OR status IS NULL)",
      [id, userId]
    );

    if (!isAdmin && event.created_by !== userId && !callerMember) {
      return res.status(403).json({ error: 'No tienes permiso para invitar usuarios a este evento' });
    }

    if (!Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ error: 'Debes seleccionar al menos un usuario para invitar' });
    }

    const invitedNames: string[] = [];

    for (let i = 0; i < userIds.length; i++) {
      const targetUserId = String(userIds[i]);
      const targetUser = await db.get('SELECT id, name, avatar_color FROM users WHERE id = ?', targetUserId);
      if (!targetUser) continue;

      const existingMember = await db.get('SELECT id, status FROM event_members WHERE event_id = ? AND user_id = ?', [id, targetUserId]);

      if (existingMember) {
        if (existingMember.status === 'accepted') {
          continue; // Already accepted
        } else if (existingMember.status === 'rejected') {
          // Re-invite
          await db.run("UPDATE event_members SET status = 'pending', invited_by = ? WHERE id = ?", [userId, existingMember.id]);
          invitedNames.push(targetUser.name);
        }
      } else {
        const mId = `mem_${Date.now()}_${Math.random().toString(36).substring(2, 7)}_${i}`;
        await db.run(
          `INSERT INTO event_members (id, event_id, name, user_id, status, invited_by, avatar_color) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [mId, id, targetUser.name, targetUser.id, 'pending', userId, targetUser.avatar_color || '#3b82f6']
        );
        invitedNames.push(targetUser.name);
      }
    }

    if (invitedNames.length > 0) {
      await logActivity(
        id,
        req.user!.name,
        `invitó al evento a: ${invitedNames.join(', ')}`
      );
    }

    const updatedMembers = await db.all('SELECT * FROM event_members WHERE event_id = ?', id);

    return res.json({
      message: invitedNames.length > 0 ? `Invitaciones enviadas a: ${invitedNames.join(', ')}` : 'Los usuarios ya forman parte del evento',
      members: updatedMembers,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/events/:id/members/:memberId - Remove member or cancel invitation
router.delete('/:id/members/:memberId', async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const memberId = String(req.params.memberId);
    const db = await getDb();
    const userId = req.user!.id;
    const isAdmin = req.user!.role === 'admin';

    const event = await db.get('SELECT * FROM events WHERE id = ?', id);
    if (!event) return res.status(404).json({ error: 'Evento no encontrado' });

    const member = await db.get('SELECT * FROM event_members WHERE id = ? AND event_id = ?', [memberId, id]);
    if (!member) return res.status(404).json({ error: 'Miembro no encontrado' });

    // Permissions: Creator, admin, or the member themselves
    const isCreator = event.created_by === userId;
    const isSelf = member.user_id === userId;

    if (!isAdmin && !isCreator && !isSelf) {
      return res.status(403).json({ error: 'No tienes permiso para eliminar a este participante' });
    }

    // Check if member has recorded expenses or splits or settlements
    const hasExpensesPaid = await db.get('SELECT COUNT(*) as count FROM expenses WHERE payer_id = ?', memberId);
    const hasSplits = await db.get('SELECT COUNT(*) as count FROM expense_splits WHERE member_id = ?', memberId);
    const hasSettlements = await db.get(
      'SELECT COUNT(*) as count FROM settlements WHERE from_member_id = ? OR to_member_id = ?',
      [memberId, memberId]
    );

    if (
      (hasExpensesPaid?.count || 0) > 0 ||
      (hasSplits?.count || 0) > 0 ||
      (hasSettlements?.count || 0) > 0
    ) {
      return res.status(400).json({
        error: `No se puede eliminar a "${member.name}" porque ya tiene gastos o pagos asociados en el historial del evento.`,
      });
    }

    await db.run('DELETE FROM event_members WHERE id = ?', memberId);

    await logActivity(
      id,
      req.user!.name,
      `eliminó a ${member.name} del evento`
    );

    return res.json({ message: `Participante "${member.name}" removido del evento` });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/events/:id/report - Get comprehensive report data
router.get('/:id/report', async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const db = await getDb();

    const event = await db.get(
      `SELECT e.*, u.name as creator_name 
       FROM events e 
       LEFT JOIN users u ON e.created_by = u.id 
       WHERE e.id = ?`,
      id
    );

    if (!event) return res.status(404).json({ error: 'Evento no encontrado' });

    const members = await db.all(
      `SELECT em.*, u.username 
       FROM event_members em 
       LEFT JOIN users u ON em.user_id = u.id 
       WHERE em.event_id = ?`,
      id
    );

    const expenses = await db.all(
      `SELECT exp.*, m.name as payer_name, m.avatar_color as payer_color
       FROM expenses exp
       JOIN event_members m ON exp.payer_id = m.id
       WHERE exp.event_id = ?
       ORDER BY exp.date DESC, exp.created_at DESC`,
      id
    );

    for (const exp of expenses) {
      const splits = await db.all(
        `SELECT es.*, m.name as member_name 
         FROM expense_splits es
         JOIN event_members m ON es.member_id = m.id
         WHERE es.expense_id = ?`,
        exp.id
      );
      exp.splits = splits;
    }

    const settlements = await db.all(
      `SELECT s.*, fm.name as from_name, tm.name as to_name
       FROM settlements s
       JOIN event_members fm ON s.from_member_id = fm.id
       JOIN event_members tm ON s.to_member_id = tm.id
       WHERE s.event_id = ?
       ORDER BY s.date DESC`,
      id
    );

    const balanceSummary = await calculateEventBalances(id);

    // Category breakdown
    const categoryMap: Record<string, { total: number; count: number }> = {};
    for (const exp of expenses) {
      const cat = exp.category || 'General';
      if (!categoryMap[cat]) categoryMap[cat] = { total: 0, count: 0 };
      categoryMap[cat].total += exp.amount;
      categoryMap[cat].count += 1;
    }

    const totalSpent = balanceSummary.totalSpent || 0;
    const categoryBreakdown = Object.keys(categoryMap).map((cat) => ({
      category: cat,
      total: categoryMap[cat].total,
      count: categoryMap[cat].count,
      percentage: totalSpent > 0 ? Math.round((categoryMap[cat].total / totalSpent) * 1000) / 10 : 0,
    })).sort((a, b) => b.total - a.total);

    return res.json({
      event,
      members,
      expenses,
      settlements,
      balanceSummary,
      categoryBreakdown,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/events/:id/export/csv - Export event data to CSV format
router.get('/:id/export/csv', async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const db = await getDb();

    const event = await db.get(
      `SELECT e.*, u.name as creator_name 
       FROM events e 
       LEFT JOIN users u ON e.created_by = u.id 
       WHERE e.id = ?`,
      id
    );

    if (!event) return res.status(404).json({ error: 'Evento no encontrado' });

    const members = await db.all(
      `SELECT * FROM event_members WHERE event_id = ? ORDER BY name ASC`,
      id
    );

    const expenses = await db.all(
      `SELECT exp.*, m.name as payer_name, u.name as creator_name
       FROM expenses exp
       JOIN event_members m ON exp.payer_id = m.id
       LEFT JOIN users u ON exp.created_by = u.id
       WHERE exp.event_id = ?
       ORDER BY exp.date ASC, exp.created_at ASC`,
      id
    );

    for (const exp of expenses) {
      const splits = await db.all(
        `SELECT es.*, m.name as member_name 
         FROM expense_splits es
         JOIN event_members m ON es.member_id = m.id
         WHERE es.expense_id = ?`,
        exp.id
      );
      exp.splits = splits;
    }

    const settlements = await db.all(
      `SELECT s.*, fm.name as from_name, tm.name as to_name
       FROM settlements s
       JOIN event_members fm ON s.from_member_id = fm.id
       JOIN event_members tm ON s.to_member_id = tm.id
       WHERE s.event_id = ?
       ORDER BY s.date ASC`,
      id
    );

    const balanceSummary = await calculateEventBalances(id);

    // Helper for escaping CSV values
    const escapeCsv = (val: any) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const lines: string[] = [];

    // Header: UTF-8 BOM
    lines.push(`=== REPORTE DE EVENTO: ${event.name} ===`);
    lines.push(`ID Evento,${escapeCsv(event.id)}`);
    lines.push(`Nombre,${escapeCsv(event.name)}`);
    lines.push(`Fecha,${escapeCsv(event.date)}`);
    lines.push(`Moneda Principal,${escapeCsv(event.currency)}`);
    lines.push(`Descripción,${escapeCsv(event.description || 'Sin descripción')}`);
    lines.push(`Creador,${escapeCsv(event.creator_name || 'Desconocido')}`);
    lines.push(`Total Gastado,${escapeCsv(balanceSummary.totalSpent.toFixed(2))} ${escapeCsv(event.currency)}`);
    lines.push(`Total Participantes,${escapeCsv(members.length)}`);
    lines.push('');

    // Section 1: Expenses
    lines.push('=== GASTOS REGISTRADOS ===');
    lines.push('ID Gasto,Fecha,Título,Categoría,Tienda/Lugar,Monto,Moneda,Pagado Por,Tipo División,División Detallada');
    for (const exp of expenses) {
      const splitsSummary = exp.splits
        .map((s: any) => `${s.member_name}: $${s.amount.toFixed(2)}`)
        .join(' | ');
      lines.push([
        escapeCsv(exp.id),
        escapeCsv(exp.date),
        escapeCsv(exp.title),
        escapeCsv(exp.category || 'General'),
        escapeCsv(exp.location_store || '-'),
        escapeCsv(exp.amount.toFixed(2)),
        escapeCsv(exp.currency),
        escapeCsv(exp.payer_name),
        escapeCsv(exp.split_type),
        escapeCsv(splitsSummary),
      ].join(','));
    }
    lines.push('');

    // Section 2: Member Balances
    lines.push('=== RESUMEN DE BALANCES POR PARTICIPANTE ===');
    lines.push('Participante,Estado,Total Pagado,Total Consumido,Pagos Directos Realizados,Pagos Directos Recibidos,Balance Neto,Moneda');
    for (const b of balanceSummary.memberBalances) {
      const mObj = members.find((m) => m.id === b.memberId);
      lines.push([
        escapeCsv(b.memberName),
        escapeCsv(mObj?.status === 'pending' ? 'Pendiente de aceptar' : 'Aceptado'),
        escapeCsv(b.totalPaid.toFixed(2)),
        escapeCsv(b.totalOwed.toFixed(2)),
        escapeCsv(b.totalSettledPaid.toFixed(2)),
        escapeCsv(b.totalSettledReceived.toFixed(2)),
        escapeCsv(b.netBalance.toFixed(2)),
        escapeCsv(event.currency),
      ].join(','));
    }
    lines.push('');

    // Section 3: Registered Settlements
    lines.push('=== PAGOS DIRECTOS Y LIQUIDACIONES REGISTRADAS ===');
    lines.push('ID Pago,Fecha,Pagador (De),Receptor (Para),Monto,Moneda,Notas');
    for (const s of settlements) {
      lines.push([
        escapeCsv(s.id),
        escapeCsv(s.date),
        escapeCsv(s.from_name),
        escapeCsv(s.to_name),
        escapeCsv(s.amount.toFixed(2)),
        escapeCsv(s.currency),
        escapeCsv(s.notes || '-'),
      ].join(','));
    }
    lines.push('');

    // Section 4: Suggested MinFlow Settlements
    lines.push('=== PLAN DE LIQUIDACIÓN FINAL SUGERIDO (ALGORITMO MINFLOW) ===');
    lines.push('Deudor (Debe Pagar),Receptor (Debe Recibir),Monto Sugerido,Moneda');
    for (const sugg of balanceSummary.suggestedSettlements) {
      lines.push([
        escapeCsv(sugg.fromMemberName),
        escapeCsv(sugg.toMemberName),
        escapeCsv(sugg.amount.toFixed(2)),
        escapeCsv(sugg.currency),
      ].join(','));
    }

    const csvContent = '\uFEFF' + lines.join('\r\n');
    const safeFilename = event.name.replace(/[^a-z0-9]/gi, '_').toLowerCase();

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="splitflow_${safeFilename}_${event.date}.csv"`);
    return res.send(csvContent);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/events/:id - Delete an event (Creator or Admin)
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const db = await getDb();
    const userId = req.user!.id;
    const isAdmin = req.user!.role === 'admin';

    const event = await db.get('SELECT * FROM events WHERE id = ?', id);
    if (!event) {
      return res.status(404).json({ error: 'Evento no encontrado' });
    }

    if (!isAdmin && event.created_by !== userId) {
      return res.status(403).json({ error: 'Solo el creador o el administrador pueden eliminar este evento' });
    }

    await db.run('DELETE FROM events WHERE id = ?', id);

    return res.json({ message: `Evento "${event.name}" eliminado correctamente` });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
