import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getDb } from '../db/connection';
import { ENV } from '../config/env';
import { requireAuth, AuthRequest } from '../middleware/auth.middleware';
import { handleServerError } from '../utils/errors';

const router = Router();

const MIN_PASSWORD_LENGTH = 8;

function setAuthCookie(res: Response, token: string) {
  res.cookie('token', token, {
    httpOnly: true,
    // `secure` solo cuando hay HTTPS (COOKIE_SECURE=true). Sobre HTTP plano debe ser
    // false o el navegador descarta la cookie y la sesión no sobrevive a un refresh.
    secure: ENV.COOKIE_SECURE,
    // 'lax' permite que la cookie viaje en navegaciones same-site (recargas, enlaces),
    // manteniendo la protección CSRF frente a envíos cross-site.
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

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
    setAuthCookie(res, token);

    return res.json({
      message: 'Inicio de sesión exitoso',
      token,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
        avatarColor: user.avatar_color,
        mustChangePassword: !!user.must_change_password,
      },
    });
  } catch (err: any) {
    return handleServerError(res, err, 'auth/login');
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
    const user = await db.get('SELECT id, username, name, role, avatar_color, must_change_password FROM users WHERE id = ?', req.user!.id);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    return res.json({
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      avatarColor: user.avatar_color,
      mustChangePassword: !!user.must_change_password,
    });
  } catch (err: any) {
    return handleServerError(res, err, 'auth/me');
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
    return handleServerError(res, err, 'auth/profile');
  }
});

// CHANGE PASSWORD
router.put('/password', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Se requiere la contraseña actual y la nueva contraseña' });
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: `La nueva contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres` });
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

    // Al cambiar la contraseña también se limpia la marca de "cambio obligatorio".
    await db.run('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?', [newHash, req.user!.id]);

    return res.json({ message: 'Contraseña actualizada con éxito' });
  } catch (err: any) {
    return handleServerError(res, err, 'auth/password');
  }
});

export default router;
