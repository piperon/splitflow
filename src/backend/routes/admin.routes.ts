import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { getDb } from '../db/connection';
import { requireAuth, requireAdmin, AuthRequest } from '../middleware/auth.middleware';
import { genId } from '../utils/id';
import { handleServerError } from '../utils/errors';

const MIN_PASSWORD_LENGTH = 8;

const router = Router();

router.use(requireAuth);
router.use(requireAdmin);

// GET /api/admin/users - List all users
router.get('/users', async (req: AuthRequest, res: Response) => {
  try {
    const db = await getDb();
    const users = await db.all(`
      SELECT id, username, name, role, avatar_color, created_at
      FROM users
      ORDER BY created_at DESC
    `);
    return res.json(users);
  } catch (err: any) {
    return handleServerError(res, err, 'admin');
  }
});

// POST /api/admin/users - Create new user
router.post('/users', async (req: AuthRequest, res: Response) => {
  try {
    const { username, name, password, role } = req.body;

    if (!username || !name || !password) {
      return res.status(400).json({ error: 'Usuario, nombre y contraseña son requeridos' });
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres` });
    }

    const cleanUsername = username.trim().toLowerCase();
    const db = await getDb();

    const existing = await db.get('SELECT id FROM users WHERE username = ?', cleanUsername);
    if (existing) {
      return res.status(400).json({ error: 'El nombre de usuario ya existe' });
    }

    const userRole = role === 'admin' ? 'admin' : 'user';
    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(password, salt);
    const userId = genId('usr');

    const colors = ['#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#06b6d4', '#64748b'];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];

    await db.run(
      `INSERT INTO users (id, username, name, password_hash, role, avatar_color) VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, cleanUsername, name.trim(), passwordHash, userRole, randomColor]
    );

    return res.status(201).json({
      message: 'Usuario creado exitosamente',
      user: {
        id: userId,
        username: cleanUsername,
        name: name.trim(),
        role: userRole,
        avatarColor: randomColor,
      },
    });
  } catch (err: any) {
    return handleServerError(res, err, 'admin');
  }
});

// PUT /api/admin/users/:id/reset-password
router.put('/users/:id/reset-password', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: `La nueva contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres` });
    }

    const db = await getDb();
    const user = await db.get('SELECT id FROM users WHERE id = ?', id);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(newPassword, salt);

    await db.run('UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?', [passwordHash, id]);

    return res.json({ message: 'Contraseña restablecida con éxito. El usuario deberá cambiarla al iniciar sesión.' });
  } catch (err: any) {
    return handleServerError(res, err, 'admin');
  }
});

// DELETE /api/admin/users/:id - Delete a user
router.delete('/users/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const db = await getDb();

    const user = await db.get('SELECT username FROM users WHERE id = ?', id);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    if (user.username === 'pipe') {
      return res.status(400).json({ error: 'No se puede eliminar al usuario administrador principal (pipe)' });
    }

    if (req.user!.id === id) {
      return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta en sesión' });
    }

    await db.run('DELETE FROM users WHERE id = ?', id);

    return res.json({ message: 'Usuario eliminado exitosamente' });
  } catch (err: any) {
    return handleServerError(res, err, 'admin');
  }
});

// GET /api/admin/events - List all events globally for admin control
router.get('/events', async (req: AuthRequest, res: Response) => {
  try {
    const db = await getDb();
    const events = await db.all(`
      SELECT e.*, 
             u.name as creator_name,
             (SELECT COUNT(*) FROM event_members WHERE event_id = e.id) as member_count,
             (SELECT COALESCE(SUM(amount), 0) FROM expenses WHERE event_id = e.id) as total_expenses
      FROM events e
      LEFT JOIN users u ON e.created_by = u.id
      ORDER BY e.created_at DESC
    `);
    return res.json(events);
  } catch (err: any) {
    return handleServerError(res, err, 'admin');
  }
});

// DELETE /api/admin/events/:id - Delete any event (Admin level)
router.delete('/events/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const db = await getDb();

    const event = await db.get('SELECT name FROM events WHERE id = ?', id);
    if (!event) {
      return res.status(404).json({ error: 'Evento no encontrado' });
    }

    await db.run('DELETE FROM events WHERE id = ?', id);

    return res.json({ message: `Evento "${event.name}" eliminado por el Administrador` });
  } catch (err: any) {
    return handleServerError(res, err, 'admin');
  }
});

// GET /api/admin/expenses - List all expenses globally for admin control
router.get('/expenses', async (req: AuthRequest, res: Response) => {
  try {
    const db = await getDb();
    const expenses = await db.all(`
      SELECT ex.*, 
             e.name as event_name,
             pm.name as payer_name,
             u.name as creator_name
      FROM expenses ex
      JOIN events e ON ex.event_id = e.id
      JOIN event_members pm ON ex.payer_id = pm.id
      LEFT JOIN users u ON ex.created_by = u.id
      ORDER BY ex.created_at DESC
    `);
    return res.json(expenses);
  } catch (err: any) {
    return handleServerError(res, err, 'admin');
  }
});

// DELETE /api/admin/expenses/:id - Delete any expense (Admin level)
router.delete('/expenses/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const db = await getDb();

    const expense = await db.get('SELECT title, amount, currency FROM expenses WHERE id = ?', id);
    if (!expense) {
      return res.status(404).json({ error: 'Gasto no encontrado' });
    }

    await db.run('DELETE FROM expenses WHERE id = ?', id);

    return res.json({ message: `Gasto "${expense.title}" por $${expense.amount.toFixed(2)} ${expense.currency} eliminado por el Administrador` });
  } catch (err: any) {
    return handleServerError(res, err, 'admin');
  }
});

// GET /api/admin/stats
router.get('/stats', async (req: AuthRequest, res: Response) => {
  try {
    const db = await getDb();

    const totalUsersRow = await db.get('SELECT COUNT(*) as count FROM users');
    const totalEventsRow = await db.get('SELECT COUNT(*) as count FROM events');
    const totalExpensesRow = await db.get('SELECT COUNT(*) as count FROM expenses');
    const totalVolumeRow = await db.get('SELECT COALESCE(SUM(amount), 0) as total FROM expenses');
    const recentLogs = await db.all('SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 20');

    return res.json({
      totalUsers: totalUsersRow?.count || 0,
      totalEvents: totalEventsRow?.count || 0,
      totalExpenses: totalExpensesRow?.count || 0,
      totalVolume: totalVolumeRow?.total || 0,
      recentLogs,
    });
  } catch (err: any) {
    return handleServerError(res, err, 'admin');
  }
});

export default router;
