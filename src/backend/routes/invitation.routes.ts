import { Router, Response } from 'express';
import { getDb } from '../db/connection';
import { requireAuth, AuthRequest } from '../middleware/auth.middleware';
import { logActivity } from './event.routes';
import { handleServerError } from '../utils/errors';

const router = Router();

router.use(requireAuth);

// GET /api/invitations - List pending invitations for current user
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const db = await getDb();
    const userId = req.user!.id;

    const invitations = await db.all(
      `SELECT em.id as member_id,
              em.event_id,
              em.status,
              em.created_at as invited_at,
              e.name as event_name,
              e.description as event_description,
              e.currency as event_currency,
              e.date as event_date,
              e.image_url as event_image_url,
              u_inv.name as inviter_name,
              u_cre.name as creator_name,
              (SELECT COUNT(*) FROM event_members WHERE event_id = e.id AND (status = 'accepted' OR status IS NULL)) as accepted_members_count
       FROM event_members em
       JOIN events e ON em.event_id = e.id
       LEFT JOIN users u_inv ON em.invited_by = u_inv.id
       LEFT JOIN users u_cre ON e.created_by = u_cre.id
       WHERE em.user_id = ? AND em.status = 'pending'
       ORDER BY em.created_at DESC`,
      userId
    );

    return res.json(invitations);
  } catch (err: any) {
    return handleServerError(res, err, 'invitations');
  }
});

// POST /api/invitations/:memberId/accept - Accept event invitation
router.post('/:memberId/accept', async (req: AuthRequest, res: Response) => {
  try {
    const { memberId } = req.params;
    const db = await getDb();
    const userId = req.user!.id;

    const member = await db.get(
      `SELECT em.*, e.name as event_name 
       FROM event_members em 
       JOIN events e ON em.event_id = e.id 
       WHERE em.id = ? AND em.user_id = ?`,
      [memberId, userId]
    );

    if (!member) {
      return res.status(404).json({ error: 'Invitación no encontrada o no tienes permisos para responderla' });
    }

    if (member.status === 'accepted') {
      return res.json({ message: 'Ya eres miembro activo de este evento', eventId: member.event_id });
    }

    await db.run("UPDATE event_members SET status = 'accepted' WHERE id = ?", memberId);

    const currentUser = await db.get('SELECT name FROM users WHERE id = ?', userId);
    await logActivity(
      member.event_id,
      currentUser?.name || req.user!.name,
      `aceptó la invitación al evento "${member.event_name}"`
    );

    return res.json({
      message: `¡Te has unido al evento "${member.event_name}"!`,
      eventId: member.event_id,
    });
  } catch (err: any) {
    return handleServerError(res, err, 'invitations');
  }
});

// POST /api/invitations/:memberId/reject - Reject event invitation
router.post('/:memberId/reject', async (req: AuthRequest, res: Response) => {
  try {
    const { memberId } = req.params;
    const db = await getDb();
    const userId = req.user!.id;

    const member = await db.get(
      `SELECT em.*, e.name as event_name 
       FROM event_members em 
       JOIN events e ON em.event_id = e.id 
       WHERE em.id = ? AND em.user_id = ?`,
      [memberId, userId]
    );

    if (!member) {
      return res.status(404).json({ error: 'Invitación no encontrada o no tienes permisos para responderla' });
    }

    await db.run('DELETE FROM event_members WHERE id = ?', memberId);

    const currentUser = await db.get('SELECT name FROM users WHERE id = ?', userId);
    await logActivity(
      member.event_id,
      currentUser?.name || req.user!.name,
      `declinó la invitación al evento "${member.event_name}"`
    );

    return res.json({
      message: `Has rechazado la invitación al evento "${member.event_name}"`,
    });
  } catch (err: any) {
    return handleServerError(res, err, 'invitations');
  }
});

export default router;
