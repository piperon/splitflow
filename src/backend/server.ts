import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { ENV } from './config/env';
import { initDatabase } from './db/connection';
import authRoutes from './routes/auth.routes';
import adminRoutes from './routes/admin.routes';
import userRoutes from './routes/user.routes';
import invitationRoutes from './routes/invitation.routes';
import eventRoutes from './routes/event.routes';
import expenseRoutes from './routes/expense.routes';
import settlementRoutes from './routes/settlement.routes';

const app = express();

// La app se sirve desde el mismo origen que la API en producción, por lo que CORS
// solo es relevante en desarrollo o para orígenes explícitamente permitidos.
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Peticiones same-origin o herramientas sin cabecera Origin (curl, healthcheck)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    // En desarrollo, permitir localhost (Vite dev server en cualquier puerto)
    if (ENV.NODE_ENV !== 'production' && /^https?:\/\/localhost(:\d+)?$/.test(origin)) {
      return callback(null, true);
    }
    // Origen no permitido: NO se lanza error (eso devolvería 500 y rompería incluso
    // las peticiones same-origin en modo CORS, como el <script type="module" crossorigin>
    // que genera Vite). Se responde sin cabeceras CORS: las peticiones same-origin
    // funcionan igual y el navegador bloquea la lectura cross-origin (que es el objetivo).
    return callback(null, false);
  },
  credentials: true,
}));

// Límite amplio (50MB) SOLO en las rutas que reciben adjuntos base64 (fotos, recibos, portadas).
// El resto de la API usa un límite estricto para reducir la superficie de DoS por memoria.
app.use('/api/events', express.json({ limit: '50mb' }));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ limit: '100kb', extended: true }));
app.use(cookieParser());

// Rate limiting: freno estricto al login (anti fuerza bruta) y freno general a la API.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos de inicio de sesión. Espera unos minutos e inténtalo de nuevo.' },
});
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/auth/login', loginLimiter);
app.use('/api', apiLimiter);

// Healthcheck Endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'SplitFlow',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    port: ENV.PORT,
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/users', userRoutes);
app.use('/api/invitations', invitationRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/events/:eventId/expenses', expenseRoutes);
app.use('/api/events/:eventId/settlements', settlementRoutes);

// Serve static frontend files in production
const publicPath = path.join(process.cwd(), 'dist', 'public');
if (fs.existsSync(publicPath)) {
  app.use(express.static(publicPath));
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(publicPath, 'index.html'));
    }
  });
} else {
  app.get('/', (req, res) => {
    res.send('SplitFlow API is running. (Frontend static dist build not found yet)');
  });
}

const PORT = ENV.PORT;

// Initialize Database & Start Server
initDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 SplitFlow Server running on port ${PORT}`);
    console.log(`📡 Healthcheck available at http://localhost:${PORT}/api/health`);
  });
}).catch((err) => {
  console.error('❌ Failed to initialize database:', err);
});
