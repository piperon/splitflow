import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { ENV } from '../config/env';

let dbInstance: Database | null = null;

export async function getDb(): Promise<Database> {
  if (dbInstance) return dbInstance;

  const dbDir = path.dirname(ENV.DB_PATH);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  dbInstance = await open({
    filename: ENV.DB_PATH,
    driver: sqlite3.Database,
  });

  await dbInstance.exec('PRAGMA journal_mode = WAL;');
  await dbInstance.exec('PRAGMA foreign_keys = ON;');

  return dbInstance;
}

export async function initDatabase() {
  const db = await getDb();

  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      avatar_color TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      currency TEXT NOT NULL DEFAULT 'COP',
      date TEXT NOT NULL,
      image_url TEXT,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS event_members (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'accepted',
      invited_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      avatar_color TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL,
      category TEXT DEFAULT 'General',
      location_store TEXT,
      attachment_url TEXT,
      date TEXT NOT NULL,
      payer_id TEXT NOT NULL REFERENCES event_members(id) ON DELETE CASCADE,
      split_type TEXT NOT NULL DEFAULT 'equal',
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS expense_splits (
      id TEXT PRIMARY KEY,
      expense_id TEXT NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
      member_id TEXT NOT NULL REFERENCES event_members(id) ON DELETE CASCADE,
      amount REAL NOT NULL,
      percentage REAL,
      shares REAL
    );

    CREATE TABLE IF NOT EXISTS settlements (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      from_member_id TEXT NOT NULL REFERENCES event_members(id) ON DELETE CASCADE,
      to_member_id TEXT NOT NULL REFERENCES event_members(id) ON DELETE CASCADE,
      amount REAL NOT NULL,
      currency TEXT NOT NULL,
      date TEXT NOT NULL,
      notes TEXT,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_name TEXT NOT NULL,
      action TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Migrations for existing DB tables (idempotentes: "duplicate column" es esperado y se ignora)
  const safeMigrate = async (sql: string) => {
    try {
      await db.exec(sql);
    } catch (err: any) {
      if (!/duplicate column name/i.test(err?.message || '')) {
        console.error('[SplitFlow] Migración fallida:', sql, err);
      }
    }
  };

  await safeMigrate('ALTER TABLE events ADD COLUMN image_url TEXT;');
  await safeMigrate('ALTER TABLE expenses ADD COLUMN location_store TEXT;');
  await safeMigrate('ALTER TABLE expenses ADD COLUMN attachment_url TEXT;');
  await safeMigrate("ALTER TABLE event_members ADD COLUMN status TEXT NOT NULL DEFAULT 'accepted';");
  await safeMigrate('ALTER TABLE event_members ADD COLUMN invited_by TEXT REFERENCES users(id) ON DELETE SET NULL;');
  await safeMigrate('ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0;');

  // Índices para acelerar lecturas por clave foránea (dashboard, detalle, reportes)
  await db.exec(`
    CREATE INDEX IF NOT EXISTS idx_event_members_event ON event_members(event_id);
    CREATE INDEX IF NOT EXISTS idx_event_members_user ON event_members(user_id);
    CREATE INDEX IF NOT EXISTS idx_expenses_event ON expenses(event_id);
    CREATE INDEX IF NOT EXISTS idx_expense_splits_expense ON expense_splits(expense_id);
    CREATE INDEX IF NOT EXISTS idx_expense_splits_member ON expense_splits(member_id);
    CREATE INDEX IF NOT EXISTS idx_settlements_event ON settlements(event_id);
    CREATE INDEX IF NOT EXISTS idx_activity_logs_event ON activity_logs(event_id);
  `);

  await seedInitialAdmin();
}

async function seedInitialAdmin() {
  const db = await getDb();
  const admin = await db.get(`SELECT * FROM users WHERE username = 'pipe'`);

  if (!admin) {
    // Usa la contraseña provista por entorno o genera una aleatoria fuerte.
    const provided = ENV.ADMIN_INITIAL_PASSWORD.trim();
    const generated = !provided;
    const initialPassword = provided || crypto.randomBytes(12).toString('base64url');

    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(initialPassword, salt);
    // Si la contraseña fue autogenerada, forzamos su cambio en el primer inicio de sesión.
    const mustChange = generated ? 1 : 0;

    const pipeId = 'usr_pipe_admin';
    await db.run(
      `INSERT INTO users (id, username, name, password_hash, role, avatar_color, must_change_password) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [pipeId, 'pipe', 'Pipe (Admin)', passwordHash, 'admin', '#10b981', mustChange]
    );

    if (generated) {
      console.log('\n============================================================');
      console.log('✅ Usuario administrador inicial creado: "pipe"');
      console.log(`🔑 Contraseña temporal (cámbiala al ingresar): ${initialPassword}`);
      console.log('   Defina ADMIN_INITIAL_PASSWORD para fijar una propia.');
      console.log('============================================================\n');
    } else {
      console.log('✅ Usuario administrador inicial "pipe" creado con la contraseña provista (ADMIN_INITIAL_PASSWORD).');
    }
  }
}
