import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'path';
import fs from 'fs';
import { ENV } from './config/env';
import { initDatabase } from './db/connection';
import authRoutes from './routes/auth.routes';
import adminRoutes from './routes/admin.routes';
import eventRoutes from './routes/event.routes';
import expenseRoutes from './routes/expense.routes';
import settlementRoutes from './routes/settlement.routes';

const app = express();

app.use(cors({
  origin: true,
  credentials: true,
}));

app.use(express.json());
app.use(cookieParser());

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
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 SplitFlow Server running on port ${PORT}`);
    console.log(`📡 Healthcheck available at http://localhost:${PORT}/api/health`);
  });
}).catch((err) => {
  console.error('❌ Database initialization error:', err);
});
