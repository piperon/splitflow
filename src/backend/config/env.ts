import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export const ENV = {
  PORT: process.env.PORT ? parseInt(process.env.PORT, 10) : 3002,
  JWT_SECRET: process.env.JWT_SECRET || 'splitflow_default_dev_secret_change_in_production',
  DB_PATH: process.env.DB_PATH || path.join(process.cwd(), 'data', 'splitflow.db'),
  NODE_ENV: process.env.NODE_ENV || 'development',
};
