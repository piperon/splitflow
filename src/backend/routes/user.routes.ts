import { Router, Response } from 'express';
import { getDb } from '../db/connection';
import { requireAuth, AuthRequest } from '../middleware/auth.middleware';

const router = Router();

router.use(requireAuth);

// GET /api/users - List registered users to invite
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const { q } = req.query;
    const db = await getDb();

    let query = `
      SELECT id, username, name, role, avatar_color
      FROM users
    `;
    const params: any[] = [];

    if (q && typeof q === 'string' && q.trim()) {
      query += ` WHERE username LIKE ? OR name LIKE ?`;
      const searchParam = `%${q.trim()}%`;
      params.push(searchParam, searchParam);
    }

    query += ` ORDER BY name ASC`;

    const users = await db.all(query, params);
    return res.json(users);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
