import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getDb } from '../db/connection';
import { ENV } from '../config/env';
import { requireAuth, AuthRequest } from '../middleware/auth.middleware';

const router = Router();

// LOGIN
router.post('/login', async (req: AuthRequest, res: Response) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
    }

    const db = await getDb();
    const user = await db.get('SELECT * FROM users WHERE username = ?', username.trim().toLowerCase());

    if (!user) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const isMatch = bcrypt.compareSync(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const payload = {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
    };

    const token = jwt.sign(payload, ENV.JWT_SECRET, { expiresIn: '7d' });

    res.cookie('token', token, {
      httpOnly: true,
      secure: ENV.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.json({
      message: 'Inicio de sesión exitoso',
      token,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
        avatarColor: user.avatar_color,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Error en el servidor' });
  }
});

// LOGOUT
router.post('/logout', (req: AuthRequest, res: Response) => {
  res.clearCookie('token');
  return res.json({ message: 'Sesión cerrada correctamente' });
});

// ME
router.get('/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const db = await getDb();
    const user = await db.get('SELECT id, username, name, role, avatar_color FROM users WHERE id = ?', req.user!.id);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    return res.json({
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      avatarColor: user.avatar_color,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// UPDATE PROFILE
router.put('/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { name, avatarColor } = req.body;
    if (!name || name.trim() === '') {
      return res.status(400).json({ error: 'El nombre es obligatorio' });
    }

    const db = await getDb();
    await db.run('UPDATE users SET name = ?, avatar_color = ? WHERE id = ?', [
      name.trim(),
      avatarColor || '#10b981',
      req.user!.id,
    ]);

    return res.json({ message: 'Perfil actualizado correctamente' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// CHANGE PASSWORD
router.put('/password', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Se requiere la contraseña actual y la nueva contraseña' });
    }

    if (newPassword.length < 4) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 4 caracteres' });
    }

    const db = await getDb();
    const user = await db.get('SELECT password_hash FROM users WHERE id = ?', req.user!.id);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const isMatch = bcrypt.compareSync(currentPassword, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ error: 'La contraseña actual es incorrecta' });
    }

    const salt = bcrypt.genSaltSync(10);
    const newHash = bcrypt.hashSync(newPassword, salt);

    await db.run('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user!.id]);

    return res.json({ message: 'Contraseña actualizada con éxito' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
