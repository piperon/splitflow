import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config();

let dbPath = process.env.DB_PATH || path.join(process.cwd(), 'data', 'splitflow.db');

// If running natively on host outside Docker container and /app doesn't exist, fallback to local ./data folder
if (dbPath.startsWith('/app/') && !fs.existsSync('/app')) {
  dbPath = path.join(process.cwd(), 'data', 'splitflow.db');
}

export const ENV = {
  PORT: process.env.PORT ? parseInt(process.env.PORT, 10) : 3002,
  JWT_SECRET: process.env.JWT_SECRET || 'splitflow_default_dev_secret_change_in_production',
  DB_PATH: dbPath,
  NODE_ENV: process.env.NODE_ENV || 'development',
};
